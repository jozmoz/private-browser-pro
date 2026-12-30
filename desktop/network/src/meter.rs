//! Per-profile accounting. Reserve quota before relaying bytes, including
//! in-flight transfers on other tabs. Disk checkpoints use local calendar dates.
use chrono::{Datelike, Local, NaiveDate};
use serde_json::{Value, json};
use std::{
    fs::{self, File},
    io::{self, Write},
    path::{Path, PathBuf},
    sync::{
        Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, Instant},
};

const MIB: u64 = 1 << 20;
const IO_ERROR: &str = "USAGE_UNAVAILABLE";
const BUFFER: usize = 32768;

fn path(root: &Path, id: &str) -> Result<PathBuf, String> {
    if id.is_empty()
        || id.len() > 128
        || !id
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
    {
        return Err("INVALID_PROFILE_ID".into());
    }
    Ok(root.join(format!("usage-{id}.json")))
}

fn date() -> NaiveDate {
    Local::now().date_naive()
}

#[derive(Clone)]
struct Totals {
    date: NaiveDate,
    day: u64,
    month: u64,
}
impl Totals {
    fn load(path: &Path) -> Result<Self, String> {
        let mut totals = match fs::read(path) {
            Ok(bytes) => {
                let val: Value = serde_json::from_slice(&bytes).map_err(|_| IO_ERROR)?;
                Self {
                    date: val["date"]
                        .as_str()
                        .ok_or(IO_ERROR)?
                        .parse()
                        .map_err(|_| IO_ERROR)?,
                    day: val["day"].as_u64().ok_or(IO_ERROR)?,
                    month: val["month"].as_u64().ok_or(IO_ERROR)?,
                }
            }
            Err(e) if e.kind() == io::ErrorKind::NotFound => Self {
                date: date(),
                day: 0,
                month: 0,
            },
            Err(_) => return Err(IO_ERROR.into()),
        };
        if totals.day > totals.month {
            return Err(IO_ERROR.into());
        }
        totals.refresh(date());
        Ok(totals)
    }

    fn refresh(&mut self, today: NaiveDate) {
        if today <= self.date {
            return;
        } // don't reset usage on a backward clock jump
        if (today.year(), today.month()) != (self.date.year(), self.date.month()) {
            self.month = 0;
        }
        self.day = 0;
        self.date = today;
    }

    fn add(&mut self, n: u64) {
        self.day = self.day.saturating_add(n);
        self.month = self.month.saturating_add(n);
    }

    fn save(&self, path: &Path) -> io::Result<()> {
        let tmp = path.with_extension("tmp");
        // A stale file can be left by a terminated manager; never follow it.
        match fs::remove_file(&tmp) {
            Ok(()) => (),
            Err(e) if e.kind() == io::ErrorKind::NotFound => (),
            Err(e) => return Err(e),
        }
        let mut writer = File::create_new(&tmp)?;
        let data = json!({"date":self.date.to_string(),"day":self.day,"month":self.month});
        writer.write_all(data.to_string().as_bytes())?;
        drop(writer);
        fs::rename(tmp, path)
    }
}

/// Previously stored usage, with day and month rollovers applied.
pub fn usage(root: &Path, id: &str) -> Value {
    match path(root, id).and_then(|file| Totals::load(&file)) {
        Ok(t) => {
            json!({"day":t.day,"month":t.month,"down":0,"up":0,"blocked":false,"failed":false})
        }
        Err(_) => json!({"error":IO_ERROR,"failed":true}),
    }
}

struct Direction {
    speed: u64,
    next: Instant,
    bytes: u64,
}

impl Direction {
    fn new(value: &Value) -> Result<Self, String> {
        let kib = number(value)?;
        if kib > 1_048_576 {
            return Err("INVALID_RATE".into());
        }
        Ok(Self {
            speed: kib * 1024,
            next: Instant::now(),
            bytes: 0,
        })
    }
    fn charge(&mut self, n: u64) -> Instant {
        self.bytes = self.bytes.saturating_add(n);
        let now = Instant::now();
        if self.speed == 0 {
            return now;
        }
        let nanos = (n * 1_000_000_000).div_ceil(self.speed);
        self.next = self.next.max(now) + Duration::from_nanos(nanos);
        self.next
    }
    fn quantum(&self) -> usize {
        if self.speed == 0 {
            BUFFER
        } else {
            (self.speed / 50).clamp(1, BUFFER as u64) as usize
        }
    }
}

fn number(v: &Value) -> Result<u64, String> {
    if v.is_null() {
        return Ok(0);
    }
    v.as_u64().ok_or_else(|| "INVALID_LIMIT".to_string())
}

fn cap(value: &Value) -> Result<u64, String> {
    match number(value)? {
        0 => Ok(u64::MAX),
        n => n
            .checked_mul(MIB)
            .ok_or_else(|| "INVALID_LIMIT".to_string()),
    }
}

struct State {
    totals: Totals,
    daily: u64,
    monthly: u64,
    upload: Direction,
    download: Direction,
    budget: u64,
    saved: Instant,
    dirty: bool,
    error: bool,
    pending: usize,
}

impl State {
    fn available(&self) -> u64 {
        self.daily
            .saturating_sub(self.totals.day)
            .min(self.monthly.saturating_sub(self.totals.month))
    }
    fn rollover(&mut self) {
        let today = date();
        if self.totals.date < today {
            self.totals.refresh(today);
            self.budget = 0;
        }
    }
    fn take(&mut self, path: &Path, up: bool, requested: usize) -> io::Result<(usize, Instant)> {
        if self.error {
            return Err(io::Error::other(IO_ERROR));
        }
        self.rollover();
        let available = self.available();
        if available == 0 {
            return Err(io::ErrorKind::QuotaExceeded.into());
        }
        let direction = if up {
            &mut self.upload
        } else {
            &mut self.download
        };
        let n = (requested.min(direction.quantum()) as u64).min(available);
        if self.daily != u64::MAX || self.monthly != u64::MAX {
            // A hard exit can overcount at most one block, never bypass a cap.
            if self.budget < n {
                let block = available.min(256 * 1024);
                let mut projected = self.totals.clone();
                projected.add(block);
                if let Err(e) = projected.save(path) {
                    self.error = true;
                    return Err(e);
                }
                self.budget = block;
            }
            self.budget -= n;
        }
        self.totals.add(n);
        self.dirty = true;
        if self.daily == u64::MAX
            && self.monthly == u64::MAX
            && self.saved.elapsed() >= Duration::from_secs(1)
        {
            if let Err(e) = self.totals.save(path) {
                self.error = true;
                return Err(e);
            }
            self.saved = Instant::now();
            self.dirty = false;
        }
        Ok((n as usize, direction.charge(n)))
    }
}

pub(crate) struct Meter {
    path: PathBuf,
    _lock: File,
    state: Mutex<State>,
    pub(crate) failed: AtomicBool,
    pub(crate) stop: tokio::sync::Notify,
}

// Count in-flight reservations so an exact cap can close idle connections
// immediately without losing the last permitted bytes on a throttled tab.
// Drop runs even when a connection is cancelled during its wait or write.
struct Reservation<'a>(&'a Meter);
impl Drop for Reservation<'_> {
    fn drop(&mut self) {
        if let Ok(mut state) = self.0.state.lock() {
            state.pending -= 1;
            if state.pending == 0 && state.available() == 0 {
                self.0.stop.notify_waiters();
            }
        }
    }
}

impl Meter {
    pub(crate) fn open(root: &Path, profile: &Value) -> Result<Self, String> {
        let path = path(root, profile["id"].as_str().unwrap_or_default())?;
        let lock = File::options()
            .create(true)
            .write(true)
            .truncate(false)
            .open(path.with_extension("lock"))
            .map_err(|_| IO_ERROR)?;
        lock.try_lock().map_err(|_| "USAGE_IN_USE")?;
        let state = State {
            totals: Totals::load(&path)?,
            daily: cap(&profile["dailyMiB"])?,
            monthly: cap(&profile["monthlyMiB"])?,
            upload: Direction::new(&profile["bandwidth"]["upload"])?,
            download: Direction::new(&profile["bandwidth"]["download"])?,
            budget: 0,
            saved: Instant::now(),
            dirty: false,
            error: false,
            pending: 0,
        };
        Ok(Self {
            path,
            _lock: lock,
            state: Mutex::new(state),
            failed: AtomicBool::new(false),
            stop: tokio::sync::Notify::new(),
        })
    }

    pub(crate) fn stats(&self) -> Value {
        let Ok(mut s) = self.state.lock() else {
            return json!({"failed":true,"blocked":true});
        };
        s.rollover();
        json!({"down":s.download.bytes,"up":s.upload.bytes,"day":s.totals.day,"month":s.totals.month,
            "blocked":s.error||s.available()==0, "failed":s.error||self.failed.load(Ordering::Relaxed)})
    }

    pub(crate) fn blocked(&self) -> bool {
        self.state
            .lock()
            .map(|mut s| {
                s.rollover();
                s.error || s.available() == 0
            })
            .unwrap_or(true)
    }

    pub(crate) async fn send<W: tokio::io::AsyncWrite + Unpin>(
        &self,
        up: bool,
        mut data: &[u8],
        dst: &mut W,
    ) -> io::Result<()> {
        use tokio::io::AsyncWriteExt;
        while !data.is_empty() {
            let (n, at, _reservation) = {
                let mut state = self.state.lock().map_err(|_| io::Error::other(IO_ERROR))?;
                let result = state.take(&self.path, up, data.len());
                if state.error {
                    self.stop.notify_waiters();
                }
                let (n, at) = result?;
                let reservation = if state.daily != u64::MAX || state.monthly != u64::MAX {
                    state.pending += 1;
                    Some(Reservation(self))
                } else {
                    None
                };
                (n, at, reservation)
            };
            if at > Instant::now() {
                tokio::time::sleep_until(at.into()).await;
            }
            dst.write_all(&data[..n]).await?;
            data = &data[n..];
        }
        Ok(())
    }
}

impl Drop for Meter {
    fn drop(&mut self) {
        if let Ok(s) = self.state.get_mut()
            && s.dirty
        {
            let _ = s.totals.save(&self.path);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn local_day_month_and_backwards_clock() {
        let when = |year, month, day| NaiveDate::from_ymd_opt(year, month, day).unwrap();
        let mut totals = Totals {
            date: when(2024, 2, 28),
            day: 20,
            month: 40,
        };
        totals.refresh(when(2024, 2, 29));
        assert_eq!((totals.day, totals.month), (0, 40));
        totals.add(77);
        totals.refresh(when(2024, 2, 28));
        assert_eq!((totals.day, totals.month), (77, 117));
        totals.refresh(when(2024, 3, 1));
        assert_eq!((totals.day, totals.month), (0, 0));
        totals.add(50);
        totals.refresh(when(2025, 3, 1));
        assert_eq!((totals.day, totals.month), (0, 0));
    }
}
