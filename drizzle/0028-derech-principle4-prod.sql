-- Idempotent production update: the fourth principle on /derech is renamed to "מסורות משלימות"
-- and its two sentences are replaced (approved by the author, 2026-12-19). Safe to run repeatedly.
UPDATE `derechPage` SET `content` = REPLACE(`content`, 'מנגנון אחד, מסורות רבות', 'מסורות משלימות');
UPDATE `derechPage` SET `content` = REPLACE(`content`, 'כשמסורות שמעולם לא נפגשו מתכנסות לאותה ארכיטקטורה — זו ראיה שהמנגנון אמיתי.', 'כל מסורת מאירה חלק אחר של הדרך, והן משלימות זו את זו.');
UPDATE `derechPage` SET `content` = REPLACE(`content`, 'איננו מסכמים הוגים — אנחנו עוקבים אחרי מנגנון אחד המופיע אצל כולם, ובוחרים מכל הוגה רק את הקטעים שמתארים אותו.', 'איננו מסכמים הוגים. אנחנו לוקחים מכל הוגה את מה שהוא מוסיף לדרך.');
