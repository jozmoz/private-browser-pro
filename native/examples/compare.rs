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
        "recovery" => {
            use jozmoz::recovery::{Collection, Store};
            use std::fs;
            let dir = std::env::temp_dir().join(format!("jozmoz-bench-{}", std::process::id()));
            fs::create_dir(&dir).unwrap();
            let mut store = Store::open(&dir).unwrap();
            let sample = b"[\n  {\n    \"id\": \"demo\"\n  }\n]";
            let which = Collection::Profiles;
            store.save(which, sample, None).unwrap();
            let start = Instant::now();
            for _ in 0..n {
                store.save(which, sample, Some(sample)).unwrap();
                assert!(
                    store
                        .recover(which, |raw| (raw == sample).then(|| raw.to_vec()))
                        .unwrap()
                );
            }
            eprintln!("{:.3}", start.elapsed().as_secs_f64() * 1000.);
            print!("{}", fs::read_to_string(dir.join("profiles.json")).unwrap());
            fs::remove_dir_all(dir).unwrap();
        }
        "local" => measure(n, || {
            use jozmoz::policy::{allowed_host, local_address};
            let hosts = [
                " localhost:39145 ",
                "127.0.0.1:39145",
                "LOCALHOST:39145",
                "localhost:39146",
                "[::1]:39145",
                "localhost:039145",
                "example.test:39145",
            ];
            let addrs = ["::1", "127.0.0.1", "::ffff:127.0.0.1", "127.0.0.2"];
            hosts
                .iter()
                .map(|h| allowed_host(black_box(h), 39145))
                .chain(addrs.iter().map(|h| local_address(black_box(h))))
                .map(|b| if b { '1' } else { '0' })
                .collect()
        }),
        "header" => measure(n, || {
            [0, 9999, 10000, 210000, 1000000, 1000001]
                .iter()
                .map(|&n| {
                    if jozmoz::policy::bundle_parameters(
                        black_box("pbkdf2-sha256"),
                        black_box(n),
                        16,
                        12,
                        16,
                    ) {
                        '1'
                    } else {
                        '0'
                    }
                })
                .collect()
        }),
        "versions" => measure(n, || {
            jozmoz::lifecycle::newest(black_box([
                "9.9.8.100",
                "11.10.2.3",
                "11.2.4.5",
                "22.0",
                "90.0.0.1x",
            ]))
            .unwrap()
            .to_owned()
        }),
        "sessions" => {
            let records: Vec<_> = (0..200).map(|i| format!("p{}", i % 20)).collect();
            let ids: Vec<_> = records
                .iter()
                .map(|s| jozmoz::ProfileId::parse(s).unwrap())
                .collect();
            measure(n, || {
                jozmoz::lifecycle::snapshot(black_box(ids.iter().copied()))
                    .iter()
                    .map(|(name, count)| format!("{name}={count}"))
                    .collect::<Vec<_>>()
                    .join(",")
            });
        }
        _ => panic!("unexpected comparison"),
    }
}
