#![forbid(unsafe_code)]
use jozmoz::{ProfileId, clean_group, clean_name};
use std::{
    fmt::Write,
    hint::black_box,
    io::{self, BufRead},
    time::Instant,
};

fn hex(units: &[u16]) -> String {
    let mut output = String::new();
    for byte in units.iter().flat_map(|u| u.to_le_bytes()) {
        write!(&mut output, "{byte:02x}").unwrap();
    }
    output
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut values = Vec::new();
    for line in io::stdin().lock().lines() {
        let line = line?;
        if !line.is_ascii() || !line.len().is_multiple_of(2) {
            return Err("invalid hex".into());
        }
        let bytes = (0..line.len())
            .step_by(2)
            .map(|i| u8::from_str_radix(&line[i..i + 2], 16))
            .collect::<Result<Vec<_>, _>>()?;
        let value = String::from_utf8(bytes)?;
        println!(
            "{}:{}:{}",
            u8::from(ProfileId::parse(&value).is_some()),
            hex(&clean_name(&value)),
            hex(&clean_group(&value))
        );
        values.push(value);
    }
    let start = Instant::now();
    let mut sum = 0;
    for _ in 0..1000 {
        for v in &values {
            let s = black_box(v);
            sum += usize::from(ProfileId::parse(s).is_some())
                + clean_name(s).len()
                + clean_group(s).len();
        }
    }
    println!(
        "{{\"sum\":{sum},\"ms\":{}}}",
        start.elapsed().as_secs_f64() * 1000.0
    );
    Ok(())
}
