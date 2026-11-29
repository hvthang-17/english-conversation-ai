import { Icon } from '../../../shared/ui/Icon'
import { navigation, sections, type AdminSection } from '../model/navigation'

export function AdminNavigation({ section, collapsed, onNavigate, onToggleCollapsed }: {
  section: AdminSection; collapsed: boolean; onNavigate: (section: AdminSection) => void; onToggleCollapsed: () => void
}) {
  function buttons(keys: readonly AdminSection[]) {
    return keys.map(key => {
      const item = sections[key]
      return <button key={key} type="button" aria-current={section === key ? 'page' : undefined}
        title={collapsed ? item.label : undefined} onClick={() => onNavigate(key)}>
        <Icon name={item.icon} /><span>{item.label}</span>
      </button>
    })
  }
  return <nav aria-label="Mục quản trị">
    {navigation.map(group =>
      <section className="admin-nav-group" key={group.id} aria-labelledby={'admin-group-' + group.id}>
        <div className="admin-nav-group-heading"><p id={'admin-group-' + group.id}>{group.label}</p>{group.id === 'operations' && <button type="button" className="button-quiet admin-collapse" aria-expanded={!collapsed} title={collapsed ? 'Mở rộng điều hướng' : 'Thu gọn điều hướng'} aria-label={collapsed ? 'Mở rộng điều hướng' : 'Thu gọn điều hướng'} onClick={onToggleCollapsed}><Icon name={collapsed ? 'panelOpen' : 'panelClose'} size={20} /></button>}</div>{buttons(group.keys)}
      </section>)}
  </nav>
}
