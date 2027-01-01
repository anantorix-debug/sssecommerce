import Image from 'next/image';
import { Hammer, MapPin, ShieldCheck } from 'lucide-react';

/** Who is shown on the About page. Fill name and role to show the caption. */
export const FOUNDER = {
  photo: '/images/about/founder.jpg',
  width: 1050,
  height: 1400,
  name: 'Yogeshwaran S',
  role: 'Proprietor, SSS Furniture',
};

export const FACTS = [
  { icon: MapPin, title: 'Made in Salem', body: 'Our furniture is made here in Salem, Tamil Nadu.' },
  { icon: Hammer, title: 'Made to order', body: 'Each piece is made for you after you order.' },
  { icon: ShieldCheck, title: 'Warranty included', body: 'Every piece comes with a written warranty.' },
];

export function FounderSection() {
  const { photo, width, height, name, role } = FOUNDER;
  return (
    <section aria-labelledby="founder-title" className="relative isolate overflow-hidden bg-[#14110e] py-16 text-white lg:py-28">
      <div aria-hidden className="pointer-events-none absolute -left-40 top-1/3 -z-10 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle,rgb(196_154_82/0.22),transparent_65%)]" />
      <div aria-hidden className="pointer-events-none absolute -right-32 -top-24 -z-10 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgb(142_16_18/0.25),transparent_65%)]" />

      <div className="container-x grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="reveal relative mx-auto w-full max-w-[26rem] lg:col-span-5 lg:max-w-none">
          <div aria-hidden className="absolute -inset-3 -z-10 translate-x-5 translate-y-5 rounded-[2rem] border border-[#c49a52]/40" />
          <div data-tilt className="founder-photo relative overflow-hidden rounded-[1.75rem] bg-white/5 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7)]">
            <span aria-hidden className="tilt-glare" />
            <Image
              src={photo}
              alt={name ? `${name}${role ? `, ${role}` : ''}` : 'The team at SSS Furniture, Salem'}
              width={width}
              height={height}
              sizes="(min-width: 1024px) 40vw, 26rem"
              className="h-auto w-full object-cover"
              priority={false}
            />
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(180deg,transparent,rgb(20_17_14/0.75))]" />
            {name && (
              <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6">
                <p className="font-display text-[1.5rem] leading-tight">{name}</p>
                {role && <p className="text-[0.86rem] text-white/75">{role}</p>}
              </div>
            )}
          </div>
          <div className="absolute -right-2 top-6 rounded-full border border-[#c49a52]/40 bg-[#14110e]/85 px-4 py-2 text-[0.8rem] font-medium text-white shadow-lg backdrop-blur-md sm:-right-6">
            Salem, Tamil Nadu
          </div>
        </div>

        <div className="grid gap-8 lg:col-span-7">
          <div className="reveal grid gap-4">
            <p className="eyebrow text-[#c49a52]">The people behind it</p>
            <h2 id="founder-title" className="display-lg">
              Furniture made by people
              <br className="hidden sm:block" /> you can meet.
            </h2>
            <p className="max-w-[36rem] text-[1.02rem] leading-relaxed text-white/75">
              SSS Furniture is a Salem shop, not a faraway warehouse. Visit our showroom, see the wood and fabric for yourself, and talk to the people who make and deliver your furniture.
            </p>
          </div>

          <ul className="grid gap-3 sm:grid-cols-3">
            {FACTS.map((f, i) => (
              <li key={f.title} className="reveal" style={{ ['--reveal-delay' as string]: `${i * 90}ms` }}>
                <div data-tilt className="group relative h-full overflow-hidden rounded-2xl border border-white/10 bg-white/[0.04] p-5 transition-colors duration-500 hover:border-[#c49a52]/50 hover:bg-white/[0.07]">
                  <span aria-hidden className="tilt-glare" />
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#c49a52]/15 text-[#e0bd7a] transition-colors duration-500 group-hover:bg-[#c49a52] group-hover:text-[#14110e]">
                    <f.icon className="h-5 w-5" strokeWidth={1.7} />
                  </span>
                  <p className="mt-4 font-medium">{f.title}</p>
                  <p className="mt-1 text-[0.88rem] leading-relaxed text-white/65">{f.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
