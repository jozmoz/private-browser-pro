#![forbid(unsafe_code)]

use jozmoz::{ProfileId, storage::StorageRoot};
use std::{
    env,
    io::{self, Read, Write},
    path::PathBuf,
};

fn frame(input: &mut impl Read) -> io::Result<String> {
    let mut header = [0; 4];
    input.read_exact(&mut header)?;
    let len = u32::from_le_bytes(header) as usize;
    if !(1..=192).contains(&len) {
        return Err(io::ErrorKind::InvalidData.into());
    }
    let mut buffer = vec![0; len];
    input.read_exact(&mut buffer)?;
    String::from_utf8(buffer).map_err(|_| io::ErrorKind::InvalidData.into())
}

fn reply(root: &StorageRoot, request: &str) -> Option<String> {
    let mut parts = request.split('\t');
    if parts.next()? != "storage-v1" {
        return None;
    }
    let seq = parts.next()?.parse::<u32>().ok()?;
    let id = ProfileId::parse(parts.next()?)?;
    if parts.next().is_some() {
        return None;
    }
    let prefix = format!("storage-v1\t{seq}");
    Some(match root.report(id) {
        Ok(r) => format!(
            "{prefix}\t{}\t{}\t{}\t{}\t{}",
            u8::from(r.exists),
            r.total,
            r.cache,
            r.cookies,
            r.extensions
        ),
        Err(e) if e.kind() == io::ErrorKind::PermissionDenied => format!("{prefix}\tBLOCKED"),
        Err(_) => format!("{prefix}\tIO"),
    })
}

fn main() -> io::Result<()> {
    let arg = env::args_os().nth(1).ok_or(io::ErrorKind::InvalidInput)?;
    if arg == "--bandwidth" {
        let mut args = env::args().skip(2);
        let mut number = || {
            args.next()
                .and_then(|v| v.parse::<u64>().ok())
                .ok_or(io::ErrorKind::InvalidInput)
        };
        let port = u16::try_from(number()?).map_err(|_| io::ErrorKind::InvalidInput)?;
        return jozmoz::bandwidth::serve(port, number()?, number()?);
    }
    let root = StorageRoot::open(PathBuf::from(arg))?;
    let mut input = io::stdin().lock();
    let mut output = io::stdout().lock();
    loop {
        let request = match frame(&mut input) {
            Err(e) if e.kind() == io::ErrorKind::UnexpectedEof => break,
            other => other?,
        };
        let response = reply(&root, &request).ok_or(io::ErrorKind::InvalidInput)?;
        output.write_all(&(response.len() as u32).to_le_bytes())?;
        output.write_all(response.as_bytes())?;
        output.flush()?;
    }
    Ok(())
}

#[cfg(test)]
mod test {
    use super::*;
    #[test]
    fn rejects_unbounded_or_corrupt_input() {
        for bytes in [
            &[0, 0, 0, 0][..],
            &[193, 0, 0, 0],
            &[1, 0, 0, 0, 255],
            &[2, 0, 0, 0, 1],
        ] {
            assert!(frame(&mut &*bytes).is_err());
        }
        assert_eq!(frame(&mut &[1u8, 0, 0, 0, 65][..]).unwrap(), "A");
    }
}
