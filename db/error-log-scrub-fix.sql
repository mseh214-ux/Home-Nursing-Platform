-- تنضيف سجل الأخطاء بقى بيحفظ اللي ينفع للتشخيص: كود خطأ React، أسماء
-- الكومبوننتس، اسم الملف، ونوع الخطأ. واللي بيتشال هو بس اللي مينفعش يتخزن:
-- أرقام التليفونات، الإيميلات، الأكواد، التوكنات، والـquery strings.
-- الروابط بتفضل زي ما هي من غير الـquery string بدل ما تتحول لـ«/other».

create or replace function public.scrub_error_text(p_text text, p_max integer default 300)
returns text language plpgsql immutable set search_path to 'public' as $fn$
declare
  s text := coalesce(p_text, '');
begin
  -- الـquery string والـhash بيتشالوا من أي رابط، والباقي بيفضل زي ما هو
  s := regexp_replace(s, '(https?://[^[:space:]"''<>?#)]*)[?#][^[:space:]"''<>)]*', '\1', 'gi');
  s := regexp_replace(s, '\?[^[:space:]"''<>)]*', '', 'g');

  -- البيانات الشخصية والأسرار
  s := regexp_replace(s, '\m[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\M', '[email]', 'g');
  s := regexp_replace(s, '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}', '[id]', 'g');
  s := regexp_replace(s, '\+?[0-9][0-9 ()-]{6,}[0-9]', '[number]', 'g');
  -- توكن = سلسلة طويلة فيها أرقام؛ أسماء النطاقات من غير أرقام بتفضل زي ما هي
  s := regexp_replace(s, '\m(?=[A-Za-z0-9_-]{24,}\M)(?=[A-Za-z0-9_-]*[0-9])[A-Za-z0-9_-]{24,}\M', '[token]', 'g');
  s := regexp_replace(s, '\m(?=[A-Z0-9]{6,10}\M)(?=[A-Z0-9]*[0-9])(?=[A-Z0-9]*[A-Z])[A-Z0-9]{6,10}\M', '[code]', 'g');

  -- النص العربي الحر بيتشال: رسايل الأخطاء التقنية إنجليزي، وأي نص عربي
  -- جوه رسالة خطأ ممكن يكون فيه اسم أو خدمة، فمش بنخزنه
  s := regexp_replace(s, E'[\u0600-\u06FF\u0750-\u077F]{2,}', ' ', 'g');
  s := regexp_replace(s, '[[:space:]]+', ' ', 'g');
  return left(btrim(s), coalesce(p_max, 300));
end $fn$;
