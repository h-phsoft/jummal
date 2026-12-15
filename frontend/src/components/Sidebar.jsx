import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ChevronLeft, ChevronRight, ChevronDown, LayoutDashboard, Search,
  Type, Hash, GitCommit, BookOpen, Wrench, PieChart,
  Calculator, Table2, Grid3x3, Sigma, Layers, TextSelect, Scale, FlaskConical,
  GitBranch, ArrowLeftRight, BarChart3, LayoutGrid, Dices, BookMarked
} from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';

// هل المسار الحالي يخص هذا العنصر؟
function matchesPath(itemPath, pathname) {
  const current = pathname.replace(/\/+$/, '') || '/';
  return current === itemPath || current.startsWith(itemPath + '/');
}

export default function Sidebar({ isOpen, setIsOpen, overlay, onNavigate }) {
  const { t } = useTranslation();
  const { pathname } = useLocation();

  // ترتيب المجموعات: الدراسات، ثم أدوات الجمّل، ثم الإحصائيات
  const menuItems = [
    {
      key: 'studies',
      title: t('studies'),
      icon: <BookOpen size={18} />,
      items: [
        { name: t('menu_study_chapter'), icon: <Search size={18} />, path: '/workspace/study-chapter' },
        { name: t('menu_study_verse'), icon: <Search size={18} />, path: '/workspace/study-verse' },
        { name: t('menu_study_char'), icon: <Type size={18} />, path: '/workspace/study-char' },
        { name: t('menu_study_root'), icon: <GitBranch size={18} />, path: '/workspace/study-root' },
        { name: t('menu_study_range'), icon: <TextSelect size={18} />, path: '/workspace/study-range' },
        { name: t('menu_compare_ranges'), icon: <Scale size={18} />, path: '/workspace/compare-ranges' },
        { name: t('menu_math_lab'), icon: <FlaskConical size={18} />, path: '/workspace/math-lab' },
        { name: t('menu_symmetric_chapters'), icon: <GitCommit size={18} />, path: '/workspace/symmetric-chapters' },
        { name: t('menu_symmetric_verses'), icon: <GitCommit size={18} />, path: '/workspace/symmetric-verses' },
        { name: t('menu_symmetric_words'), icon: <GitCommit size={18} />, path: '/workspace/symmetric-words' },
        { name: t('menu_opposite_words'), icon: <ArrowLeftRight size={18} />, path: '/workspace/opposite-words' },
      ]
    },
    {
      key: 'tools_jummal',
      title: t('tools_jummal'),
      icon: <Wrench size={18} />,
      items: [
        { name: t('tool_unified'), icon: <Layers size={18} />, path: '/workspace/unified' },
        { name: t('tool_jummal'), icon: <Calculator size={18} />, path: '/workspace/jummal' },
        { name: t('tool_tables'), icon: <Table2 size={18} />, path: '/workspace/tables' },
        { name: t('tool_wefq'), icon: <Grid3x3 size={18} />, path: '/workspace/wefq' },
        { name: t('tool_number_search'), icon: <Search size={18} />, path: '/workspace/number-search' },
        { name: t('tool_number_study'), icon: <Sigma size={18} />, path: '/workspace/number-study' },
      ]
    },
    {
      key: 'statistics',
      title: t('statistics'),
      icon: <PieChart size={18} />,
      items: [
        { name: t('menu_stats_chapters'), icon: <Hash size={18} />, path: '/workspace/surahs' },
        { name: t('menu_quran_letters'), icon: <Type size={18} />, path: '/workspace/quran-chars' },
        { name: t('menu_stats_chapter_verses'), icon: <LayoutDashboard size={18} />, path: '/workspace/chapter-verses' },
        { name: t('menu_distribution'), icon: <BarChart3 size={18} />, path: '/workspace/distribution' },
        { name: t('menu_letter_heatmap'), icon: <LayoutGrid size={18} />, path: '/workspace/letter-heatmap' },
        { name: t('menu_chance_test'), icon: <Dices size={18} />, path: '/workspace/chance-test' },
        { name: t('menu_methodology'), icon: <BookMarked size={18} />, path: '/workspace/methodology' },
      ]
    }
  ];

  const activeGroup = menuItems.find(group => group.items.some(item => matchesPath(item.path, pathname)));
  const activeKey = activeGroup ? activeGroup.key : null;

  // عند الدخول لمساحة العمل تكون المجموعات الثلاث مطوية، فتظهر عناوينها فقط
  const [openGroups, setOpenGroups] = useState({});
  const isGroupOpen = (key) => openGroups[key] === true;

  // المجموعة التي فيها الصفحة الحالية تُفتح تلقائياً
  useEffect(() => {
    if (activeKey && openGroups[activeKey] !== true) {
      setOpenGroups(prev => ({ ...prev, [activeKey]: true }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey]);

  const toggleGroup = (key) => {
    setOpenGroups(prev => ({ ...prev, [key]: prev[key] !== true }));
  };

  return (
    <aside className={`sidebar ${isOpen ? 'sidebar-open' : 'sidebar-closed'} ${overlay ? 'sidebar-overlay' : ''}`}>
      <div className="sidebar-head" style={{ justifyContent: isOpen ? 'flex-end' : 'center' }}>
        <button
          type="button"
          className="sidebar-toggle"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={t('toggle_menu')}
          title={t('toggle_menu')}
        >
          {isOpen ? <ChevronLeft /> : <ChevronRight />}
        </button>
      </div>

      <nav className="sidebar-nav" aria-label={t('sidebar_nav')}>
        {menuItems.map(group => {
          const open = isGroupOpen(group.key);
          const listId = `sidebar-group-${group.key}`;
          const groupLabel = open ? t('sidebar_group_collapse', { name: group.title }) : t('sidebar_group_expand', { name: group.title });
          return (
            <div key={group.key} className={`sidebar-group ${group.key === activeKey ? 'sidebar-group-active' : ''}`}>
              <button
                type="button"
                className="sidebar-group-header"
                onClick={() => toggleGroup(group.key)}
                aria-expanded={open}
                aria-controls={listId}
                aria-label={isOpen ? undefined : groupLabel}
                title={isOpen ? groupLabel : group.title}
              >
                <span className="sidebar-group-icon">{group.icon}</span>
                {isOpen && <span className="sidebar-group-title">{group.title}</span>}
                <ChevronDown
                  size={isOpen ? 16 : 12}
                  className={`sidebar-group-chevron ${open ? 'is-open' : ''}`}
                  aria-hidden="true"
                />
              </button>
              {open && (
                <ul id={listId} className="sidebar-group-items">
                  {group.items.map(item => (
                    <li key={item.path}>
                      <NavLink
                        to={item.path}
                        title={isOpen ? undefined : item.name}
                        aria-label={isOpen ? undefined : item.name}
                        onClick={onNavigate}
                        className={({ isActive }) => `sidebar-link ${isActive ? 'active-nav-link' : 'nav-link'}`}
                      >
                        <span className="sidebar-link-icon">{item.icon}</span>
                        {isOpen && <span className="sidebar-link-text">{item.name}</span>}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
