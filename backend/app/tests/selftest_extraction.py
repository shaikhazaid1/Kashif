"""Run with: docker exec kashif-backend python -m app.tests.selftest_extraction"""
from app.reports.extraction import extract_indicators, iban_is_valid

CASES = [
    (
        "Arabic SMS with link and phone",
        "عزيزي العميل، تم إيقاف حسابك في بنفت. حدث بياناتك على http://benefit-bh-verify.com/login أو اتصل على +973 3612 0000",
        {
            ("url", "http://benefit-bh-verify.com/login"),
            ("domain", "benefit-bh-verify.com"),
            ("phone", "+97336120000"),
        },
    ),
    (
        "Link without http and an email",
        "Your parcel is waiting. Pay 0.500 BD at aramex-bh.top/pay or contact support@aramex-help.com.",
        {
            ("url", "http://aramex-bh.top/pay"),
            ("domain", "aramex-bh.top"),
            ("email", "support@aramex-help.com"),
        },
    ),
    (
        "IBAN in groups and a phone in Arabic digits",
        "حول المبلغ إلى BH67 BMAG 0000 1299 1234 56 واتصل على ٣٦١٢٠٠٠٠",
        {
            ("iban", "BH67BMAG00001299123456"),
            ("phone", "+97336120000"),
        },
    ),
    (
        "Same phone written in other formats",
        "Call 00973-3612-0000 or 97336120000 or 3612 0000",
        {("phone", "+97336120000")},
    ),
    (
        "Fake IBAN with wrong check digits is ignored",
        "Transfer to BH99 BMAG 0000 1299 1234 56",
        set(),
    ),
    (
        "Ordinary text and amounts are not evidence",
        "I lost 120.500 BD on 12/03/2026, see file.txt",
        set(),
    ),
]

passed = 0
for name, text, expected in CASES:
    found = {(kind.value, value) for kind, value in extract_indicators(text)}
    ok = found == expected
    passed += ok
    print(f"{'PASS' if ok else 'FAIL'}  {name}")
    for kind, value in sorted(found):
        print(f"      {kind:<7} {value}")
    if not ok:
        print(f"      missing: {sorted(expected - found)}")
        print(f"      extra:   {sorted(found - expected)}")
    print()

ok = iban_is_valid("BH67BMAG00001299123456") and not iban_is_valid("BH99BMAG00001299123456")
passed += ok
print(f"{'PASS' if ok else 'FAIL'}  IBAN check digits are verified\n")

print(f"{passed}/{len(CASES) + 1} tests passed")