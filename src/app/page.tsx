import Link from "next/link";
import { Burst } from "@/components/Burst";
import { ProductCard } from "@/components/ProductCard";
import { Shell } from "@/components/Shell";
import { getActiveProducts } from "@/lib/products";
import { getPublishedReviews } from "@/lib/reviews";
import { activePromoPercent, getSettings, stampImageFor } from "@/lib/settings";

// ديناميكي عشان وضع الصيانة يعرف إذا اللي يتصفح هي صاحبة المتجر
export const dynamic = "force-dynamic";

function safeUrl(u: string) {
  return /^https:\/\//.test(u) ? u : "";
}

export default async function Home() {
  const [settings, products, reviews] = await Promise.all([getSettings(), getActiveProducts(), getPublishedReviews()]);
  const promo = activePromoPercent(settings);
  const marquee = [...settings.marquee, ...settings.marquee];
  const [titleFirst, ...titleRest] = settings.heroTitle.split("\n");

  return (
    <Shell settings={settings}>
      <main className="container">
        <div className="frame">
          <section className="hero">
            <div className="hero-copy">
              <span className="hero-eyebrow latin">{settings.heroEyebrow}</span>
              <h1 className="hero-title display">
                {titleFirst}
                {titleRest.length > 0 && (
                  <>
                    {"\n"}
                    <span className="accent">{titleRest.join("\n")}</span>
                  </>
                )}
              </h1>
              <p className="hero-slogan latin">{settings.slogan}</p>
              {settings.heroSubtitle && <p className="hero-sub">{settings.heroSubtitle}</p>}
              <div className="hero-actions">
                <Link href="#menu" className="btn">{settings.heroCta}</Link>
                <Link href="#loyalty" className="btn btn-light">بطاقة الولاء</Link>
              </div>
            </div>
            <div className="hero-art">
              {settings.heroImage ? (
                <div className="hero-photo"><img src={settings.heroImage} alt="لام ماتشا" /></div>
              ) : (
                <>
                  <Burst className="burst" points={32} />
                  <Burst className="burst pink" points={24} />
                  <img className="hero-mascot" src="/brand/mascot-thumbs.png" alt="شخصية لام ماتشا" />
                </>
              )}
              <div className="hero-sticker">
                <Burst points={14} />
                <span>الكوب<br />السابع<br />علينا</span>
              </div>
            </div>
          </section>

          <div className="marquee" aria-hidden="true">
            <div className="marquee-track">
              {marquee.map((m, i) => (
                <span key={i} className="marquee-item latin">
                  {m}
                  <img src="/brand/favicon.png" alt="" />
                </span>
              ))}
            </div>
          </div>

          {promo > 0 && (
            <section className="promo-banner" aria-label="عرض خاص">
              <div className="promo-burst">
                <Burst points={18} />
                <span><b>{promo}%</b>خصم</span>
              </div>
              <div>
                <h2 className="display">{settings.promoTitle}</h2>
                <p>{settings.promoText}{settings.promoEndsAt && ` · ينتهي ${settings.promoEndsAt}`}</p>
              </div>
              <Link href="#menu" className="btn btn-light">اطلب بالخصم</Link>
            </section>
          )}

          <section className="section" id="menu">
            <div className="section-head">
              <div>
                <div className="section-kicker latin">OUR MENU</div>
                <h2 className="section-title display">{settings.menuTitle}</h2>
              </div>
            </div>
            {products.length === 0 ? (
              <p className="empty">المنيو يتجهز… ارجع لنا قريب 💚</p>
            ) : (
              <div className="products">
                {products.map((p, i) => <ProductCard key={p.id} product={p} index={i} promo={promo} />)}
              </div>
            )}
          </section>

          <section className="section loyalty" id="loyalty">
            <div>
              <div className="section-kicker latin">LOYALTY CARD</div>
              <h2 className="section-title display">{settings.loyaltyTitle}</h2>
              <p style={{ fontSize: 18 }}>{settings.loyaltyText}</p>
              <ol className="steps">
                <li><b>1</b> اطلب وادفع بـ Apple Pay</li>
                <li><b>2</b> اضغط «أضف ختم» بعد تأكيد طلبك</li>
                <li><b>3</b> كمّل ٦ أختام والكوب السابع مجاناً</li>
              </ol>
            </div>
            <div className="stamp-card">
              <img src={stampImageFor(settings, 3)} alt="بطاقة الولاء — ٣ أختام من ٦" />
            </div>
          </section>

          {reviews.length > 0 && (
            <section className="section reviews-section" id="reviews">
              <div className="section-kicker latin">REVIEWS</div>
              <h2 className="section-title display" style={{ marginBottom: 24 }}>وش قالوا عنا</h2>
              <div className="reviews-grid">
                {reviews.map((r) => (
                  <article key={r.id} className="review-card">
                    <div className="rv-stars" aria-label={`${r.rating} من 5`}>{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</div>
                    {r.comment && <p>{r.comment}</p>}
                    <footer><b>{r.name}</b></footer>
                  </article>
                ))}
              </div>
            </section>
          )}

          <section className="section story" id="story">
            <div className="story-art">
              <Burst className="burst" points={30} />
              <img src="/brand/logo.png" alt="شعار لام ماتشا" />
            </div>
            <div>
              <div className="section-kicker latin">OUR STORY</div>
              <h2 className="section-title display">{settings.storyTitle}</h2>
              {settings.storyText && <p>{settings.storyText}</p>}
              <img src="/brand/mascot-wave.png" alt="" style={{ width: 110, marginTop: 12 }} />
            </div>
          </section>

          <footer className="footer">
            <img className="footer-mark" src="/brand/logo-mark-cream.png" alt="LAM MATCHA" />
            <div className="footer-links">
              {safeUrl(settings.instagram) && <a href={safeUrl(settings.instagram)} target="_blank" rel="noopener noreferrer">إنستقرام</a>}
              {safeUrl(settings.tiktok) && <a href={safeUrl(settings.tiktok)} target="_blank" rel="noopener noreferrer">تيك توك</a>}
              {safeUrl(settings.whatsapp) && <a href={safeUrl(settings.whatsapp)} target="_blank" rel="noopener noreferrer">واتساب</a>}
              <Link href="/checkout">السلة</Link>
            </div>
            <small className="latin">© {new Date().getFullYear()} LAM MATCHA · SIP OF HAPPINESS</small>
          </footer>
        </div>
      </main>
    </Shell>
  );
}
