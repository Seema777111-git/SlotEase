import type { ReactNode } from 'react'
import { useAuth } from '../../api/auth'

/** The title panel every dashboard screen shares: the landing page's colour field, a noun h1, one line about the data, actions. */
export function PageTitle({ title, lead, actions }: { title: string; lead?: ReactNode; actions?: ReactNode }) {
  const { business } = useAuth()
  return (
    <section className="ds-hero ds-hero-page">
      <div className="flex min-w-0 flex-col gap-1">
        {business ? <p className="text-[14px] font-bold text-[#3f3fb0]">{business.name}</p> : null}
        <h1 className="text-[26px] leading-tight sm:text-title">{title}</h1>
        {lead ? <p className="ds-hero-sub text-[15px]">{lead}</p> : null}
      </div>
      {actions ? <div className="ds-hero-actions flex flex-wrap items-center gap-2">{actions}</div> : null}
    </section>
  )
}
