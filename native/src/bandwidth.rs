//! Profile-scoped, full duplex traffic shaping. Both endpoints are loopback.
//! The manager supplies only the bridge port and rates. No proxy secrets here.
use std::{
    io::{self, Read, Write},
    net::{Ipv4Addr, Shutdown, TcpListener, TcpStream},
    sync::{Arc, Mutex},
    thread,
    time::{Duration, Instant},
};

const MAX_CONNECTIONS: usize = 128;
const MAX_KIB: u64 = 1_048_576;
const BUFFER: usize = 32 * 1024;

struct Pace {
    bytes_per_sec: u64,
    next: Mutex<Instant>,
}

impl Pace {
    fn new(kib: u64) -> io::Result<Self> {
        if kib > MAX_KIB {
            return Err(io::ErrorKind::InvalidInput.into());
        }
        Ok(Self {
            bytes_per_sec: kib * 1024,
            next: Mutex::new(Instant::now()),
        })
    }

    // Reserve at most 20 ms of one direction per turn. Idle time cannot
    // accumulate credit, even if a fresh connection opens for each request.
    fn quantum(&self) -> usize {
        if self.bytes_per_sec == 0 {
            BUFFER
        } else {
            (self.bytes_per_sec / 50).clamp(1, BUFFER as u64) as usize
        }
    }

    fn reserve(&self, bytes: usize, now: Instant) -> io::Result<Instant> {
        if self.bytes_per_sec == 0 {
            return Ok(now);
        }
        let nanos = (bytes as u64 * 1_000_000_000).div_ceil(self.bytes_per_sec);
        let mut next = self.next.lock().map_err(|_| io::ErrorKind::Other)?;
        *next = now.max(*next) + Duration::from_nanos(nanos);
        Ok(*next)
    }
}

struct Rates {
    download: Pace,
    upload: Pace,
}

fn pump(mut src: &TcpStream, mut dst: &TcpStream, rate: &Pace) -> io::Result<()> {
    let mut buf = vec![0; rate.quantum()];
    loop {
        let n = match src.read(&mut buf) {
            Ok(0) => return dst.shutdown(Shutdown::Write),
            Ok(n) => n,
            Err(e) if e.kind() == io::ErrorKind::Interrupted => continue,
            Err(e) => return Err(e),
        };
        let until = rate.reserve(n, Instant::now())?;
        let wait = until.saturating_duration_since(Instant::now());
        if !wait.is_zero() {
            thread::sleep(wait);
        }
        dst.write_all(&buf[..n])?;
    }
}

fn forward(client: TcpStream, port: u16, rates: Arc<Rates>) -> io::Result<()> {
    let local =
        TcpStream::connect_timeout(&(Ipv4Addr::LOCALHOST, port).into(), Duration::from_secs(5))?;
    for stream in [&client, &local] {
        stream.set_nodelay(true)?;
        stream.set_read_timeout(Some(Duration::from_secs(300)))?;
        stream.set_write_timeout(Some(Duration::from_secs(300)))?;
    }
    thread::scope(|scope| {
        fn run(from: &TcpStream, to: &TcpStream, pace: &Pace) {
            if pump(from, to, pace).is_err() {
                let _ = from.shutdown(Shutdown::Both);
                let _ = to.shutdown(Shutdown::Both);
            }
        }
        thread::Builder::new()
            .stack_size(256 * 1024)
            .spawn_scoped(scope, || run(&client, &local, &rates.upload))?;
        run(&local, &client, &rates.download);
        Ok(())
    })
}

/// One process per running profile. Parent pipe closure ends every open stream.
pub fn serve(port: u16, download: u64, upload: u64) -> io::Result<()> {
    if port == 0 || (download == 0 && upload == 0) {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    let rates = Arc::new(Rates {
        download: Pace::new(download)?,
        upload: Pace::new(upload)?,
    });
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))?;
    let bound = listener.local_addr()?.port();
    if port == bound {
        return Err(io::ErrorKind::InvalidInput.into());
    }
    thread::Builder::new().spawn(move || {
        let _ = io::stdin().read(&mut [0u8; 1]);
        std::process::exit(0);
    })?;
    writeln!(io::stdout(), "bandwidth-v1 {bound}")?;
    io::stdout().flush()?;
    for socket in listener.incoming() {
        let client = socket?;
        // One Arc per live bidirectional connection plus the listener.
        if Arc::strong_count(&rates) > MAX_CONNECTIONS {
            continue;
        }
        let shared = Arc::clone(&rates);
        thread::Builder::new()
            .stack_size(256 * 1024)
            .spawn(move || {
                let _ = forward(client, port, shared);
            })?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn no_credit_and_independent_directions() {
        let down = Pace::new(64).unwrap();
        let up = Pace::new(0).unwrap();
        let now = Instant::now() + Duration::from_secs(10);
        assert_eq!(
            down.reserve(1024, now).unwrap() - now,
            Duration::from_micros(15625)
        );
        assert_eq!(
            down.reserve(1024, now).unwrap() - now,
            Duration::from_micros(31250)
        );
        assert_eq!(up.reserve(BUFFER, now).unwrap(), now);
        assert!(Pace::new(MAX_KIB + 1).is_err());
    }
}
