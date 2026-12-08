const PICKUP_STEPS = ["استلمنا طلبك", "نحضّره الحين", "جاهز للاستلام"];
const DELIVERY_STEPS = ["استلمنا طلبك", "نحضّره الحين", "بالطريق", "وصل"];

function stepFor(status: string, delivery: boolean) {
  if (status === "completed") return delivery ? 3 : 2;
  if (status === "ready") return delivery ? 1 : 2;
  if (status === "out_for_delivery") return delivery ? 2 : 1;
  if (status === "preparing") return 1;
  return 0;
}

/** شريط تقدّم الطلب للزبون. يتحدث مع الصفحة لما تغيّر صاحبة المتجر الحالة. */
export function OrderProgress({ status, prepTime, prepNote, delivery = false }: { status: string; prepTime: string; prepNote: string; delivery?: boolean }) {
  const steps = delivery ? DELIVERY_STEPS : PICKUP_STEPS;
  const last = steps.length - 1;
  const step = stepFor(status, delivery);
  const done = step === last;
  const widths = delivery ? [14, 40, 72, 100] : [18, 60, 100];
  return (
    <section className={`panel progress-card${done ? " is-done" : ""}`} aria-live="polite">
      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={last} aria-valuenow={step} aria-valuetext={steps[step]}>
        <div className="progress-fill" style={{ width: `${widths[step]}%` }} />
      </div>
      <ol className="progress-steps" style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}>
        {steps.map((label, i) => (
          <li key={label} className={i < step ? "is-past" : i === step ? "is-current" : ""}>
            <span className="dot" aria-hidden>{i < step || done ? "✓" : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      {done ? (
        <p className="progress-text">
          {delivery ? (
            <><strong>وصل طلبك! 🎉</strong> بالعافية.</>
          ) : status === "completed" ? (
            <><strong>استلمت طلبك 💚</strong> بالعافية، ننتظرك مرة ثانية.</>
          ) : (
            <><strong>طلبك جاهز! 🎉</strong><br />تعال استلمه الحين، ولما توصل اضغط «وصلت» تحت.</>
          )}
        </p>
      ) : delivery && step === 2 ? (
        <p className="progress-text"><strong>طلبك بالطريق 🛵</strong><br />المندوب في طريقه لك</p>
      ) : (
        <p className="progress-text">
          <strong>{step === 0 ? "استلمنا طلبك وبنبدأ فيه الحين ☕" : "قاعدين نحضّر طلبك الحين 🍵"}</strong>
          {prepTime && <><br />يجهز خلال <strong>{prepTime}</strong></>}
          {prepNote && <span className="hint progress-note">{prepNote}</span>}
        </p>
      )}
    </section>
  );
}
