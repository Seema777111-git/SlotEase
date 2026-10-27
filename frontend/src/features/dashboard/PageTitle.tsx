import type { ReactNode } from 'react'

/** The title row every dashboard screen shares: a noun h1, one line about the data, actions right. */
export function PageTitle({ title, lead, actions }: { title: string; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-[24px] leading-8 font-bold sm:text-title">{title}</h1>
        {lead ? <p className="text-[16px] text-muted">{lead}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
