const STEPS = ["استلمنا طلبك", "نحضّره الحين", "جاهز للاستلام"];

function stepFor(status: string) {
  if (status === "completed") return 2;
  if (status === "preparing") return 1;
  return 0;
}

/** شريط تقدّم الطلب للزبون. يتحدث مع الصفحة لما تغيّر صاحبة المتجر الحالة. */
export function OrderProgress({ status, prepTime, prepNote }: { status: string; prepTime: string; prepNote: string }) {
  const step = stepFor(status);
  const done = step === 2;
  return (
    <section className={`panel progress-card${done ? " is-done" : ""}`} aria-live="polite">
      <div className="progress-track" role="progressbar" aria-valuemin={0} aria-valuemax={2} aria-valuenow={step} aria-valuetext={STEPS[step]}>
        <div className="progress-fill" style={{ width: `${[18, 60, 100][step]}%` }} />
      </div>
      <ol className="progress-steps">
        {STEPS.map((label, i) => (
          <li key={label} className={i < step ? "is-past" : i === step ? "is-current" : ""}>
            <span className="dot" aria-hidden>{i < step || done ? "✓" : i + 1}</span>
            {label}
          </li>
        ))}
      </ol>
      {done ? (
        <p className="progress-text"><strong>طلبك جاهز! 🎉</strong> تقدر تستلمه الحين، بالعافية.</p>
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
