//! Reference lookup for the add-entry wizard. Only builds URLs from a fixed allowlist
//! (never from user text) and parses the public fawazahmed0 datasets. Advisory only.

use serde::Serialize;
use serde_json::Value;

const HADITH_BASE: &str = "https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/";
const QURAN_BASE: &str = "https://raw.githubusercontent.com/fawazahmed0/quran-api/1/editions/ara-quranuthmanihaf/";

/// (key, dataset, Bengali title, max hadith number)
const BOOKS: &[(&str, &str, &str, u32)] = &[
    ("bukhari", "ara-bukhari", "সহীহ বুখারী", 7563),
    ("muslim", "ara-muslim", "সহীহ মুসলিম", 3033),
    ("abudawud", "ara-abudawud", "সুনানে আবু দাউদ", 5274),
    ("tirmidhi", "ara-tirmidhi", "জামে তিরমিযী", 3956),
    ("nasai", "ara-nasai", "সুনানে নাসায়ী", 5761),
    ("ibnmajah", "ara-ibnmajah", "সুনানে ইবনে মাজাহ", 4341),
    ("malik", "ara-malik", "মুয়াত্তা ইমাম মালেক", 1861),
];

#[derive(Serialize, Debug, PartialEq)]
pub struct Grade {
    pub name: String,
    pub grade: String,
}

#[derive(Serialize, Debug, PartialEq)]
pub struct Lookup {
    pub kind: String,
    pub book_bn: String,
    pub number: String,
    pub arabic: String,
    pub grades: Vec<Grade>,
    pub url: String,
    pub note: String,
}

/// Where to fetch. `full_scan` means the file must be searched by Abdul-Baqi number (Sahih Muslim).
pub struct Plan {
    pub url: String,
    pub full_scan: bool,
}

pub fn plan_hadith(book: &str, number: u32) -> Result<Plan, String> {
    let (_, ds, _, max) = BOOKS
        .iter()
        .find(|b| b.0 == book)
        .ok_or_else(|| "অজানা কিতাব".to_string())?;
    if number == 0 || number > *max {
        return Err(format!("নম্বর ১ থেকে {} এর মধ্যে হতে হবে", max));
    }
    if book == "muslim" {
        // Muslim is cited by Abdul-Baqi numbers; per-number files use a running counter, so scan the full edition.
        return Ok(Plan { url: format!("{}{}.json", HADITH_BASE, ds), full_scan: true });
    }
    Ok(Plan { url: format!("{}{}/{}.json", HADITH_BASE, ds, number), full_scan: false })
}

pub fn plan_quran(surah: u32, ayah: u32) -> Result<Plan, String> {
    if !(1..=114).contains(&surah) {
        return Err("সূরা নম্বর ১–১১৪ হতে হবে".into());
    }
    if !(1..=286).contains(&ayah) {
        return Err("আয়াত নম্বর অবৈধ".into());
    }
    Ok(Plan { url: format!("{}{}/{}.json", QURAN_BASE, surah, ayah), full_scan: false })
}

fn bn_digits(n: &str) -> String {
    n.chars()
        .map(|c| match c {
            '0'..='9' => char::from_u32('০' as u32 + (c as u32 - '0' as u32)).unwrap_or(c),
            _ => c,
        })
        .collect()
}

fn grades_of(h: &Value) -> Vec<Grade> {
    h.get("grades")
        .and_then(|g| g.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|g| {
                    Some(Grade {
                        name: g.get("name")?.as_str()?.to_string(),
                        grade: g.get("grade")?.as_str()?.to_string(),
                    })
                })
                .collect()
        })
        .unwrap_or_default()
}

pub fn parse_hadith(body: &Value, book: &str, number: u32, source_url: &str) -> Result<Lookup, String> {
    let title = BOOKS.iter().find(|b| b.0 == book).map(|b| b.2).unwrap_or("");
    let list = body
        .get("hadiths")
        .and_then(|h| h.as_array())
        .ok_or_else(|| "ডেটাসেটের ফরম্যাট অপ্রত্যাশিত".to_string())?;
    let found = if book == "muslim" {
        list.iter().find(|h| {
            h.get("arabicnumber")
                .map(|v| match v {
                    Value::Number(n) => n.as_f64().map(|f| f.trunc() as i64),
                    Value::String(s) => s.parse::<f64>().ok().map(|f| f.trunc() as i64),
                    _ => None,
                })
                .flatten()
                == Some(number as i64)
        })
    } else {
        list.iter()
            .find(|h| h.get("hadithnumber").and_then(|v| v.as_i64()) == Some(number as i64))
            .or_else(|| list.first())
    };
    let h = found.ok_or_else(|| "এই নম্বরে কোনো হাদীস পাওয়া যায়নি".to_string())?;
    let arabic = h.get("text").and_then(|t| t.as_str()).unwrap_or("").trim().to_string();
    if arabic.is_empty() {
        return Err("এই নম্বরের আরবি টেক্সট খালি".into());
    }
    Ok(Lookup {
        kind: "hadith".into(),
        book_bn: title.to_string(),
        number: bn_digits(&number.to_string()),
        arabic,
        grades: grades_of(h),
        url: source_url.to_string(),
        note: if book == "muslim" {
            "সহীহ মুসলিমের ক্ষেত্রে আব্দুল বাকীর নম্বর ধরা হয়েছে; একই নম্বরের একাধিক উপ-হাদীস থাকতে পারে, প্রথমটি দেখানো হলো।".into()
        } else {
            String::new()
        },
    })
}

pub fn parse_quran(body: &Value, surah: u32, ayah: u32, source_url: &str) -> Result<Lookup, String> {
    let text = body.get("text").and_then(|t| t.as_str()).unwrap_or("").trim().to_string();
    if text.is_empty() {
        return Err("আয়াত পাওয়া যায়নি".into());
    }
    Ok(Lookup {
        kind: "quran".into(),
        book_bn: "কুরআন".into(),
        number: format!("{}:{}", bn_digits(&surah.to_string()), bn_digits(&ayah.to_string())),
        arabic: text,
        grades: vec![],
        url: source_url.to_string(),
        note: String::new(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn plans_are_allowlisted() {
        assert!(plan_hadith("../etc", 1).is_err());
        assert!(plan_hadith("bukhari", 0).is_err());
        assert!(plan_hadith("bukhari", 99999).is_err());
        assert_eq!(
            plan_hadith("bukhari", 1166).unwrap().url,
            "https://raw.githubusercontent.com/fawazahmed0/hadith-api/1/editions/ara-bukhari/1166.json"
        );
        assert!(plan_hadith("muslim", 2726).unwrap().full_scan);
        assert!(plan_quran(0, 1).is_err());
        assert!(plan_quran(2, 255).unwrap().url.ends_with("/2/255.json"));
    }

    #[test]
    fn parses_bukhari_with_grades() {
        let b = json!({"hadiths":[{"hadithnumber":1166,"text":" نص ","grades":[{"name":"Al-Albani","grade":"Sahih"}]}]});
        let l = parse_hadith(&b, "bukhari", 1166, "u").unwrap();
        assert_eq!(l.arabic, "نص");
        assert_eq!(l.number, "১১৬৬");
        assert_eq!(l.grades, vec![Grade { name: "Al-Albani".into(), grade: "Sahih".into() }]);
    }

    #[test]
    fn muslim_uses_abdul_baqi_number() {
        let b = json!({"hadiths":[
            {"hadithnumber":2726,"arabicnumber":"1157.03","text":"A"},
            {"hadithnumber":2800,"arabicnumber":"2723.01","text":"B"},
            {"hadithnumber":2801,"arabicnumber":2723.02,"text":"C"}]});
        assert_eq!(parse_hadith(&b, "muslim", 2723, "u").unwrap().arabic, "B");
        assert!(parse_hadith(&b, "muslim", 5, "u").is_err());
    }

    #[test]
    fn parses_quran_and_rejects_empty() {
        let q = json!({"chapter":2,"verse":255,"text":"آية"});
        let l = parse_quran(&q, 2, 255, "u").unwrap();
        assert_eq!(l.number, "২:২৫৫");
        assert!(parse_quran(&json!({"text":""}), 2, 1, "u").is_err());
    }
}
