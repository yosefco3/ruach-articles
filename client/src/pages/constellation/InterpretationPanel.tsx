import { marked } from "marked";
import { Link } from "wouter";
import {
  interpretationRequest,
  type ConstellationSession,
  type InterpretationRequest,
} from "@shared/constellation";
import { useAuth } from "@/_core/hooks/useAuth";
import { AiLiveStatus } from "@/components/AiLiveStatus";
import { useTarotJob } from "@/components/tarot/useTarotJob";
import { getLoginUrl } from "@/const";
import { trpc } from "@/lib/trpc";

/** Markdown בלבד: תגית HTML שהמודל כתב מוצגת כטקסט ולא רצה בעמוד. */
const toHtml = (text: string) =>
  marked.parse(text.replace(/</g, "&lt;")) as string;

/** הכניסה עם Google יוצאת מהאתר; בחזרה הפרמטר פותח שוב את הסשן שהסתיים. */
export const FINISHED_PATH = "/constellation/session?done=1";

/**
 * פירוש AI לשולחן, רק בלחיצה. מה שנשלח נבנה ב-`interpretationRequest`: קלפים, מקומות ומה שנכתב בסשן, בלי שמות.
 * התוצאה עוברת ל-`onResult` ונשמרת עם הסשן במכשיר.
 */
export function InterpretationPanel({
  session,
  onRequest,
  onResult,
}: {
  session: ConstellationSession;
  onRequest: () => void; // הבקשה יוצאת מהמכשיר: מה שכתוב על המסך צריך לומר את זה גם אם הפירוש לא הגיע
  onResult: (interpretation: string) => void;
}) {
  const { isAuthenticated, loading } = useAuth();
  const utils = trpc.useUtils();
  const usage = trpc.constellation.myUsage.useQuery(undefined, {
    enabled: isAuthenticated && !session.aiInterpretation,
  }).data;
  const job = useTarotJob<InterpretationRequest, { interpretation: string }>(
    {
      key: "constellation",
      start: input => utils.client.constellation.interpret.mutate(input),
      poll: jobId =>
        utils.client.constellation.interpretResult.query({ jobId }),
    },
    {
      isBusinessError: (_code, message) => message === "QUOTA_EXCEEDED",
      onDone: result => {
        onResult(result.interpretation);
        void utils.constellation.myUsage.invalidate();
      },
    }
  );
  const text = session.aiInterpretation;
  const spent = usage?.remaining === 0 || !!job.error?.business;
  const failed = !!job.error && !job.error.business;

  return (
    <section className="cst-ai" aria-labelledby="cst-ai-title">
      <h2 id="cst-ai-title">פירוש לשולחן</h2>
      <AiLiveStatus
        state={
          text ? "done" : job.pending ? "loading" : failed ? "error" : "idle"
        }
      />
      {text ? (
        <>
          <div
            className="cst-ai-text"
            dangerouslySetInnerHTML={{ __html: toHtml(text) }}
          />
          <p className="cst-note">
            הפירוש נכתב בבינה מלאכותית. הוא נשמר עם הסשן, במכשיר הזה.
          </p>
        </>
      ) : job.pending ? (
        <p className="cst-note">
          הפירוש נכתב. זה לוקח דקה או שתיים, וכדאי להשאיר את העמוד פתוח.
        </p>
      ) : (
        <>
          <p className="cst-note">
            בינה מלאכותית יכולה לתאר מה רואים על השולחן שלך ולהציע שאלות. הפירוש
            מקבל את השולחן ואת מה שכתבת בסשן. הוא לא מקבל את שמך ואת השמות שנתת
            לדמויות, והאתר לא שומר את הטקסט.{" "}
            <Link href="/privacy">מדיניות הפרטיות</Link>
          </p>
          {loading ? null : !isAuthenticated ? (
            <>
              <p className="cst-note">
                כדי לקבל פירוש נכנסים עם חשבון Google. האתר מקבל ממנו שם, כתובת
                דוא"ל ותמונת פרופיל. הסשן יחכה לך כאן.
              </p>
              <a className="cst-hold" href={getLoginUrl(FINISHED_PATH)}>
                כניסה עם Google
              </a>
            </>
          ) : spent ? (
            <p>השתמשת בכל הפירושים של החודש. בתחילת החודש הבא יהיו לך חדשים.</p>
          ) : (
            <>
              {failed && (
                <p>הפירוש לא הגיע. הניסיון הזה לא נספר, ואפשר לנסות שוב.</p>
              )}
              <button
                type="button"
                className="cst-hold"
                onClick={() => {
                  onRequest();
                  job.run(interpretationRequest(session));
                }}
              >
                {failed ? "לנסות שוב" : "לקבל פירוש"}
              </button>
              {typeof usage?.remaining === "number" && (
                <p className="cst-note">
                  {usage.remaining === 1
                    ? "נשאר לך פירוש אחד החודש."
                    : `נשארו לך ${usage.remaining} פירושים החודש.`}
                </p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
