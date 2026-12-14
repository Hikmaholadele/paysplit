import { ArrowRight, BadgeCheck, Split, WalletCards } from 'lucide-react'
import { Link } from 'react-router'
import { Logo } from '../../components/Logo'
import { buttonClasses } from '../../components/ui/buttonStyles'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'

const steps = [
  {
    icon: BadgeCheck,
    title: 'Create your account and verify',
    text: 'Sign up, confirm your email, then verify your identity with BVN or NIN, or an international ID, plus a liveness check.',
  },
  {
    icon: WalletCards,
    title: 'Set up your salary partitions',
    text: 'Add your employer, salary and payday, create savings wallets, add beneficiaries and write your first split rule.',
  },
  {
    icon: Split,
    title: 'Let every payday split itself',
    text: 'When PaySplit confirms your salary, your rules move money to your wallets and beneficiaries automatically.',
  },
]

/**
 * Signed-out home page, from the design's landing page: dark hero with the
 * headline and the dashboard preview, and Login / Get Started actions.
 * The design's App Store / Google Play badges, Blog and Contact links are
 * left out because there is no app listing or page for them.
 */
export function LandingPage() {
  useDocumentTitle('Automated salary partitions')
  return (
    <div className="min-h-dvh overflow-x-clip bg-[radial-gradient(ellipse_at_bottom_left,var(--color-blue-850)_0%,#000_55%)] text-white">
      <header className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-5 sm:px-8">
        <Link to="/" aria-label="PaySplit home">
          <Logo inverted />
        </Link>
        <nav aria-label="Main" className="mx-auto hidden md:block">
          <a href="#about" className="rounded-control px-3 py-2 text-white/90 hover:text-white">
            About PaySplit
          </a>
        </nav>
        <div className="ml-auto flex items-center gap-2 md:ml-0">
          <Link to="/login" className="inline-flex h-11 items-center gap-2 rounded-control px-4 text-sm font-medium text-white hover:bg-white/10">
            Login <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          <Link to="/signup" className={buttonClasses({ size: 'md' })}>
            Get Started <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-10 pb-16 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:pt-20">
          <div className="flex flex-col gap-8">
            <h1 className="text-4xl leading-[1.05] tracking-tight sm:text-6xl">We automate salary partitions that ignite financial clarity.</h1>
            <p className="max-w-md text-lg text-white/75">
              Split every confirmed salary into savings wallets and transfers to the people you support, by rules you set once.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link to="/signup" className={buttonClasses({ size: 'lg' })}>
                Get Started <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link to="/login" className="inline-flex h-12 items-center gap-2 rounded-control border border-white/40 px-6 font-medium text-white hover:bg-white/10">
                Login
              </Link>
            </div>
          </div>
          <img
            src="/landing-dashboard.webp"
            width={880}
            height={550}
            alt="The PaySplit dashboard on a laptop, showing the salary balance, split allocation, wallets and the salary partition chart."
            className="w-full rounded-2xl"
          />
        </section>

        <section id="about" aria-labelledby="about-heading" className="scroll-mt-6 bg-surface text-ink">
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-16 sm:px-8">
            <div className="max-w-2xl">
              <h2 id="about-heading" className="text-3xl tracking-tight">
                About PaySplit
              </h2>
              <p className="mt-3 text-muted">
                PaySplit helps you decide in advance where your salary goes. Instead of moving money by hand every payday, you set split rules once and
                PaySplit applies them to each confirmed salary.
              </p>
            </div>
            <ol className="grid gap-4 md:grid-cols-3">
              {steps.map(({ icon: Icon, title, text }, index) => (
                <li key={title} className="flex flex-col gap-3 rounded-3xl bg-gradient-to-b from-brand-soft to-surface p-6">
                  <span className="grid size-11 place-items-center rounded-xl bg-brand text-white" aria-hidden="true">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="text-lg">
                    <span className="sr-only">Step {index + 1}: </span>
                    {title}
                  </h3>
                  <p className="text-sm text-muted">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>
    </div>
  )
}
