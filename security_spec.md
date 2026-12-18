# مواصفات الأمان - ساحة التحدي (Security Spec)

## 1. ثوابت البيانات (Data Invariants)
1. **عزل البيانات الحساسة (PII Isolation)**: البريد الإلكتروني ورقم الهاتف مخزنان حصراً في `/users/{userId}/private/info` ولا يقرؤهما إلا صاحب الحساب أو المشرف.
2. **منع تصعيد الصلاحيات (No Self-Assigned Roles)**: لا يمكن لأي مستخدم إنشاء حساب بدور `admin` أو تعديل حقول `role` أو `status` في ملفه.
3. **قاعدة الثلاثة لاعبين (Strict 3-Player Team Cap)**: أي فريق لا يمكن أن يتجاوز 3 أعضاء (`memberIds.size() <= 3 && memberCount <= 3`)، ولا يمكن تسجيل فريق في مسابقة أو بطولة قبل اكتماله (`memberCount == 3`).
4. **حماية الإجابات الصحيحة (Server-Only Answers)**: مجموعة `questionSecrets` محجوبة تماماً عن اللاعبين، ولا تقبل القراءة أو الكتابة إلا من المشرفين.
5. **سلامة التوقيت والمصداقية (Temporal Integrity)**: حقول `createdAt` و`updatedAt` تتحقق دائماً من `request.time`.
6. **تقييد الاستعلامات (Secure List Queries)**: لا توجد قراءات مفتوحة غير مقيدة لبيانات حساسة أو إشعارات خاصة.

## 2. حمولات الاختبار الخبيثة (Dirty Dozen Payloads)
1. إنشاء مستخدم بحقل `role: "admin"` من لاعب عادي -> `PERMISSION_DENIED`
2. إضافة حقل شبح `isVerified: true` لملف المستخدم -> `PERMISSION_DENIED`
3. قراءة `/users/{otherUid}/private/info` من مستخدم آخر -> `PERMISSION_DENIED`
4. انضمام لاعب رابع إلى فريق مكتمل (`memberIds.size() == 4`) -> `PERMISSION_DENIED`
5. تسجيل فريق غير مكتمل (`memberCount == 2`) في مسابقة -> `PERMISSION_DENIED`
6. تعديل نقاط الفريق (`totalPoints`) مباشرة من قائد الفريق -> `PERMISSION_DENIED`
7. قراءة `/questionSecrets/{qId}` من لاعب عادي -> `PERMISSION_DENIED`
8. إنشاء سؤال من لاعب غير مشرف -> `PERMISSION_DENIED`
9. تعديل مسابقة حالتها `finished` من مستخدم غير مشرف -> `PERMISSION_DENIED`
10. حقن معرف طويل (`id > 128` أو برموز غير مسموحة) -> `PERMISSION_DENIED`
11. تزوير `createdAt` بتاريخ مستقبلي أو قديم -> `PERMISSION_DENIED`
12. استعلام إشعارات مستخدم آخر (`userId != request.auth.uid && userId != 'all'`) -> `PERMISSION_DENIED`
