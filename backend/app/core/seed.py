"""
Fills Kashif with synthetic demo data. No real people, accounts or scams.

    docker exec kashif-backend python -m app.core.seed --reset

--reset deletes existing reports, cases and their related data first.
Users and the audit log are never deleted.
"""
import random
import secrets
import sys
from datetime import timedelta

from sqlalchemy import delete, select, text

import app.main  # noqa: F401  (loads every model and relationship)
from app.auth.models import Role, User
from app.core.database import SessionLocal
from app.core.security import hash_password
from app.notifications.models import Notification
from app.reports.integrity import fingerprint
from app.reports.schemas import ReportCreate, StaffReportCreate
from app.reports.service import create_report

random.seed(2026)  # the same data every time, so the demo is predictable


def make_iban(bank: str, account: str) -> str:
    """A fake Bahraini IBAN (fictional bank) with correct check digits."""
    rearranged = bank + account + "BH00"
    digits = "".join(str(int(char, 36)) for char in rearranged)
    check = 98 - int(digits) % 97
    return f"BH{check:02d}{bank}{account}"


# ----- Fictional scam infrastructure -----
BENEFIT_LINK = "https://benefit-bh-verify.com/login"
PARCEL_LINK = "https://bh-post-delivery.com/pay"
NBB_LINK = "http://nbb-secure-update.com/verify"
PARCEL_PHONE = "+97339990045"
CALLER_PHONE = "+97339990012"
JOB_PHONE = "+97336660078"
CALLER_IBAN = make_iban("KSHF", "00001234567890")
JOB_IBAN = make_iban("KSHF", "00009876543210")

# ----- Synthetic citizens (example.com is reserved for examples) -----
CITIZENS = [
    ("Fatima", "Al Mahmood", "fatima.demo@example.com", "+97339991001"),
    ("Ahmed", "Al Khalifa", "ahmed.demo@example.com", "+97339991002"),
    ("Maryam", "Hasan", "maryam.demo@example.com", "+97339991003"),
    ("Yousif", "Al Sayed", "yousif.demo@example.com", "+97339991004"),
    ("Noor", "Abdulla", "noor.demo@example.com", "+97339991005"),
    ("Hussain", "Ali", "hussain.demo@example.com", "+97339991006"),
    ("Zainab", "Jaffar", "zainab.demo@example.com", "+97339991007"),
    ("Khalid", "Al Doseri", "khalid.demo@example.com", "+97339991008"),
]

# Each report: who, channel, message, amount, how many days ago,
# and optionally the scammer's contact. "victim" means an employee entered it (FR-09).
REPORTS = [
    # Campaign 1: BenefitPay wallet "suspended"
    dict(citizen=0, source="sms", days=20, amount="0",
         text=f"BenefitPay: تم إيقاف محفظتك مؤقتاً. لإعادة التفعيل خلال 24 ساعة أدخل بياناتك: {BENEFIT_LINK}"),
    dict(citizen=1, source="sms", days=17, amount="250.000",
         text=f"BenefitPay alert: your wallet is suspended. Verify now to restore access: {BENEFIT_LINK}"),
    dict(citizen=2, source="whatsapp", days=15, amount="480.500",
         text=f"عزيزي العميل، حسابك في بنفت بحاجة إلى تحديث. اضغط على الرابط لتجنب إيقاف الخدمة {BENEFIT_LINK}"),
    dict(victim=("Salman Isa", "39992001"), source="sms", days=12, amount="1200.000",
         text=f"BenefitPay: محفظتك موقوفة. أكد هويتك الآن {BENEFIT_LINK} وإلا سيتم إغلاق الحساب"),
    dict(citizen=3, source="sms", days=9, amount="75.000",
         text=f"BenefitPay: Your wallet will be closed today. Confirm your card details: {BENEFIT_LINK}"),

    # Campaign 2: fake parcel customs fee
    dict(citizen=4, source="sms", days=14, amount="0.900",
         text=f"Bahrain Post: Your parcel is on hold due to an unpaid customs fee of 0.900 BD. Pay here: {PARCEL_LINK}"),
    dict(citizen=5, source="sms", days=11, amount="320.000",
         text=f"بريد البحرين: شحنتك معلقة بسبب رسوم جمركية 0.900 د.ب. ادفع هنا {PARCEL_LINK}"),
    dict(citizen=6, source="whatsapp", days=8, amount="0.900",
         text=f"Bahrain Post: delivery failed. Reschedule and pay 0.900 BD: {PARCEL_LINK} For help call {PARCEL_PHONE}"),
    dict(victim=("Latifa Ebrahim", "39992002"), source="email", days=5, amount="610.000",
         text=f"Customs notice: your shipment cannot be delivered until the fee is paid at {PARCEL_LINK}"),

    # Campaign 3: phone call from the "bank's fraud team" (no links at all)
    dict(victim=("Abbas Mansoor", "39992003"), source="phone_call", days=10, amount="3500.000",
         contact=CALLER_PHONE,
         text="اتصل شخص يقول إنه من قسم مكافحة الاحتيال في البنك، وطلب رمز التحقق لإيقاف عملية مشبوهة، وبعدها انسحب المبلغ."),
    dict(citizen=7, source="phone_call", days=6, amount="2200.000", contact=CALLER_PHONE,
         text=f"The caller said he was from my bank's fraud team and told me to move my savings to a safe account: {CALLER_IBAN}"),
    dict(citizen=0, source="whatsapp", days=3, amount="900.000", contact=CALLER_PHONE,
         text=f"بعد المكالمة أرسل لي رقم حساب للتحويل عشان أحمي فلوسي: {CALLER_IBAN}"),

    # Campaign 4: work-from-home job that asks for a registration fee
    dict(citizen=2, source="whatsapp", days=13, amount="15.000",
         text=f"مطلوب موظفين للعمل من المنزل، دخل يومي 30 دينار. ادفع رسوم التسجيل 15 دينار على الحساب {JOB_IBAN} وتواصل على {JOB_PHONE}"),
    dict(citizen=5, source="whatsapp", days=7, amount="45.000",
         text=f"Work from home, earn 30 BD a day. Pay the 15 BD registration fee to {JOB_IBAN} and message {JOB_PHONE}"),
    dict(victim=("Reem Saleh", "39992004"), source="website", days=4, amount="15.000",
         text=f"Saw a job advert online. They asked for a registration fee to account {JOB_IBAN} before starting."),

    # Not part of any campaign
    dict(citizen=1, source="email", days=2, amount="0",
         text=f"NBB: unusual sign-in detected on your account. Verify your identity within 12 hours: {NBB_LINK}"),
    dict(citizen=3, source="sms", days=1, amount="0",
         text="مبروك! فزت بجائزة 500 دينار، أرسل رقمك الشخصي وصورة البطاقة للاستلام."),
]

# Tables cleared by --reset (users and audit_logs are never touched)
RESET_TABLES = [
    "block_requests", "case_summaries", "case_reports", "cases",
    "report_indicators", "reports", "indicators", "notifications",
]


def get_citizens(db) -> list[User]:
    users = []
    for first, last, email, phone in CITIZENS:
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            user = User(
                first_name=first, last_name=last, email=email, phone=phone,
                # A random password nobody knows: these accounts cannot sign in
                password_hash=hash_password(secrets.token_urlsafe(24)),
                role=Role.citizen,
            )
            db.add(user)
            db.commit()
        users.append(user)
    return users


def main() -> None:
    db = SessionLocal()
    try:
        if "--reset" in sys.argv:
            for table in RESET_TABLES:
                db.execute(text(f"DELETE FROM {table}"))
            db.commit()
            print("Old reports and cases removed.")

        staff = db.scalar(
            select(User)
            .where(User.role.in_([Role.employee, Role.admin]), User.is_active.is_(True))
            .order_by(User.created_at)
        )
        if staff is None:
            raise SystemExit("Create at least one staff account first.")

        citizens = get_citizens(db)
        started = db.scalar(text("SELECT now()"))
        now = started

        # Oldest first, so cases grow in the same order as in real life
        for item in sorted(REPORTS, key=lambda r: -r["days"]):
            created_at = now - timedelta(days=item["days"], hours=random.randint(0, 10), minutes=random.randint(0, 59))
            common = dict(
                source=item["source"],
                message_text=item["text"],
                amount_lost=item["amount"],
                scammer_contact=item.get("contact"),
                incident_date=(created_at - timedelta(days=random.randint(0, 2))).date(),
            )

            if "victim" in item:
                name, phone = item["victim"]
                data = StaffReportCreate(**common, victim_name=name, victim_phone=phone)
                report = create_report(db, staff, data)
            else:
                report = create_report(db, citizens[item["citizen"]], ReportCreate(**common))

            # Move the report back in time, then fingerprint it again so the integrity check passes
            report.created_at = created_at
            report.updated_at = created_at
            report.sha256_hash = fingerprint(report)
            db.commit()

        # The reports above triggered staff notifications. They are noise for a demo, so remove them.
        db.execute(delete(Notification).where(Notification.created_at >= started))
        db.commit()

        cases = db.scalar(text("SELECT count(*) FROM cases"))
        print(f"Added {len(REPORTS)} synthetic reports. Kashif found {cases} campaigns.")
    finally:
        db.close()


if __name__ == "__main__":
    main()