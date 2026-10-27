import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { useEffect, useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../api/auth'
import { useBusinessProfile } from '../../api/owner'
import { Wordmark } from '../../components/brand/Wordmark'
import { Icon, type IconName } from '../../components/ui/Icon'
import { Skeleton } from '../../components/ui/States'
import { applyBrand } from '../../lib/brand'
import { cn } from '../../lib/cn'

export const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: '/dashboard', label: 'Today', icon: 'today', end: true },
  { to: '/dashboard/week', label: 'Week', icon: 'week' },
  { to: '/dashboard/stats', label: 'Stats', icon: 'stats' },
  { to: '/dashboard/services', label: 'Services', icon: 'services' },
  { to: '/dashboard/hours', label: 'Working hours', icon: 'hours' },
  { to: '/dashboard/settings', label: 'Settings', icon: 'settings' },
]

/** Guards every owner screen: no session, no dashboard. */
export function RequireOwner() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <ShellSkeleton />
  if (status === 'signed-out') return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />
  return <DashboardLayout />
}

function DashboardLayout() {
  const { business: session } = useAuth()
  const profile = useBusinessProfile()
  const business = profile.data ?? session!
  const [menuOpen, setMenuOpen] = useState(false)
  const location = useLocation()
  const reduce = useReducedMotion()
  const current = NAV.find((n) => (n.end ? location.pathname === n.to : location.pathname.startsWith(n.to)))

  useEffect(() => {
    if (profile.data) applyBrand(profile.data.theme)
  }, [profile.data])
  useEffect(() => {
    document.title = `${current?.label ?? 'Dashboard'} · ${business.name}`
  }, [current, business.name])

  return (
    <div className="num min-h-dvh bg-ground lg:grid lg:grid-cols-[var(--sidebar-width)_1fr]">
      {/* Desktop: labelled sidebar on the page ground (open-plane shell) */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border lg:flex">
        <SidebarContent />
      </aside>

      {/* Phone and tablet: a 48px bar with the screen's name and a menu */}
      <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-border bg-surface px-4 lg:hidden">
        <Wordmark name={business.name} logoUrl={business.theme?.logo_url} />
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Open menu"
          aria-expanded={menuOpen}
          className="grid size-11 place-items-center rounded-control text-muted hover:bg-raised"
        >
          <Icon name="menu" className="size-5" />
        </button>
      </header>
      <AnimatePresence>
        {menuOpen ? (
          <motion.div
            role="dialog"
            aria-modal
            aria-label="Menu"
            initial={reduce ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduce ? undefined : { opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-30 flex flex-col bg-surface lg:hidden"
          >
            <div className="flex h-12 items-center justify-end px-4">
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close menu" className="grid size-11 place-items-center rounded-control text-muted hover:bg-raised">
                <Icon name="close" className="size-5" />
              </button>
            </div>
            <SidebarContent large onNavigate={() => setMenuOpen(false)} />
          </motion.div>
        ) : null}
      </AnimatePresence>

      <main className="min-w-0 px-4 pt-6 pb-16 sm:px-8 lg:px-10 lg:pt-9">
        <Outlet />
      </main>
    </div>
  )
}

function SidebarContent({ large = false, onNavigate }: { large?: boolean; onNavigate?: () => void }) {
  const { business: session, user, logout } = useAuth()
  const profile = useBusinessProfile()
  const business = profile.data ?? session!
  const row = large ? 'h-12 text-[16px]' : 'h-8 text-body'
  return (
    <div className="flex flex-1 flex-col gap-6 px-3 pt-4 pb-4">
      <div className="flex flex-col gap-1 px-2">
        <Wordmark name={business.name} logoUrl={business.theme?.logo_url} />
        <span className="pl-11 text-small text-muted">SlotEase · {business.plan} plan</span>
      </div>
      <nav aria-label="Dashboard" className="flex flex-col gap-0.5">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cn(
                'flex items-center gap-2.5 rounded-[8px] px-2.5 transition-colors',
                row,
                isActive ? 'bg-accent-soft font-medium text-accent-ink' : 'text-[#4b5563] hover:bg-raised',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span className={isActive ? 'text-accent' : 'text-[#6b7280]'}>
                  <Icon name={n.icon} />
                </span>
                {n.label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto flex flex-col gap-0.5">
        <a href={`/${business.slug}`} target="_blank" rel="noopener noreferrer" className={cn('flex items-center gap-2.5 rounded-[8px] px-2.5 text-[#4b5563] hover:bg-raised', row)}>
          <Icon name="external" />
          Your booking page
        </a>
        <p className="truncate px-2.5 pt-3 text-small text-muted" title={user?.email}>
          Signed in as {user?.email}
        </p>
        <button type="button" onClick={() => void logout()} className={cn('flex items-center gap-2.5 rounded-[8px] px-2.5 text-left whitespace-nowrap text-[#4b5563] hover:bg-raised', row)}>
          <Icon name="logout" />
          Log out
        </button>
      </div>
    </div>
  )
}

function ShellSkeleton() {
  return (
    <div className="min-h-dvh bg-ground p-10" aria-busy aria-label="Loading">
      <Skeleton className="h-8 w-48" />
    </div>
  )
}
