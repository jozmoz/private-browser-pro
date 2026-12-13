#![forbid(unsafe_code)]
use jozmoz::codec::{Cookie, netscape, tags};
use std::{hint::black_box, time::Instant};

fn measure(n: usize, f: impl Fn() -> String) {
    let expected = f();
    let start = Instant::now();
    for _ in 0..n {
        black_box(f());
    }
    eprintln!("{:.3}", start.elapsed().as_secs_f64() * 1000.);
    print!("{expected}");
}

fn main() {
    let mut args = std::env::args().skip(1);
    let name = args.next().unwrap();
    let n = args.next().unwrap().parse::<usize>().unwrap();
    match name.as_str() {
        "cookies" => {
            let cookies: Vec<_> = (0..1000)
                .map(|i| Cookie {
                    domain: if i % 2 == 1 {
                        ".example.test"
                    } else {
                        "example.test"
                    },
                    http_only: i % 3 == 0,
                    secure: i % 5 == 0,
                    path: if i % 2 == 1 { "/demo" } else { "" },
                    expires: if i % 2 == 1 { Some(1234) } else { None },
                    name: "نام",
                    value: "a\tb",
                })
                .collect();
            measure(n, || netscape(black_box(&cookies)));
        }
        "tags" => measure(n, || {
            tags(black_box("   a, ،مثال ,b,c,d,e,f,g,h,i,j,k"))
                .iter()
                .map(|v| String::from_utf16(v).unwrap())
                .collect::<Vec<_>>()
                .join("|")
        }),
        _ => panic!("unexpected comparison"),
    }
}
