// =====================================================
// قائمة اختيار مع بحث: زر بشكل حقل الاختيار، يفتح قائمة فوقها حقل تصفية
// الأسهم للتنقل، الإدخال للاختيار، Esc للإغلاق، والنقر خارجها يغلقها
// القائمة تُرسم في جسم الصفحة (createPortal) بموضع ثابت محسوب من الحقل: البطاقات فيها
// backdrop-filter يحبس ما بداخلها، فلو رُسمت داخل البطاقة لظهرت تحت البطاقات التالية
// =====================================================
import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';

// أقصى عدد يُرسم في القائمة دفعة واحدة (أطول سورة 286 آية)
const MAX_SHOWN = 300;
const MARGIN = 8;
const POPUP_MAX_WIDTH = 560;
const LIST_MAX_HEIGHT = 340;
// حقل البحث وحواف القائمة فوق القائمة نفسها
const POPUP_CHROME = 70;

// موضع القائمة من موضع الحقل: تحته، أو فوقه إن لم يتسع ما تحته، ولا تخرج عن الشاشة
function popupPosition(button) {
  const r = button.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const narrow = vw <= 640;
  const width = Math.min(narrow ? r.width : Math.max(r.width, Math.min(POPUP_MAX_WIDTH, vw * 0.92)), vw - MARGIN * 2);
  const rtl = getComputedStyle(button).direction === 'rtl';
  // تبدأ من جهة بداية الحقل: يمينه في العربية ويساره في الإنجليزية
  let left = rtl ? r.right - width : r.left;
  left = Math.max(MARGIN, Math.min(left, vw - width - MARGIN));
  const below = vh - r.bottom - MARGIN;
  const above = r.top - MARGIN;
  const up = below < 220 && above > below;
  const room = Math.max(120, (up ? above : below) - 4);
  const listHeight = Math.min(LIST_MAX_HEIGHT, room - POPUP_CHROME);
  return up
    ? { left, width, bottom: vh - r.top + 4, listHeight }
    : { left, width, top: r.bottom + 4, listHeight };
}

export default function SearchSelect({
  items,
  filter,
  getKey,
  getLabel,
  renderOption,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  noResults,
  ariaLabel,
  disabled = false,
  style,
  className = ''
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const popupRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();

  const filtered = useMemo(() => (open ? filter(items, query) : []), [open, items, query, filter]);
  const shown = filtered.slice(0, MAX_SHOWN);
  const selected = items.find(item => getKey(item) === value);

  const close = () => {
    setOpen(false);
    setQuery('');
  };

  const choose = (item) => {
    onChange(item);
    close();
  };

  // عند الفتح: التركيز على حقل البحث، والعنصر المختار ظاهر ومحدد
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const index = selected ? filtered.findIndex(item => getKey(item) === value) : 0;
    setActive(Math.max(index, 0));
    if (inputRef.current) {
      inputRef.current.focus();
    }
    const onDown = (e) => {
      const inside = (rootRef.current && rootRef.current.contains(e.target))
        || (popupRef.current && popupRef.current.contains(e.target));
      if (!inside) {
        close();
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // موضع القائمة: يُحسب عند الفتح، ويتبع الحقل عند التمرير أو تغيير حجم النافذة
  useLayoutEffect(() => {
    if (!open) {
      setPos(null);
      return undefined;
    }
    const place = () => {
      if (buttonRef.current) {
        setPos(popupPosition(buttonRef.current));
      }
    };
    place();
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
    };
  }, [open]);

  // إبقاء العنصر المحدد ظاهراً عند التنقل بالأسهم
  useEffect(() => {
    if (!open || !listRef.current) {
      return;
    }
    const node = listRef.current.querySelector(`[data-index="${active}"]`);
    if (node) {
      node.scrollIntoView({ block: 'nearest' });
    }
  }, [active, open]);

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive(i => Math.min(i + 1, shown.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(i => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (shown[active]) {
        choose(shown[active]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    }
  };

  return (
    <div ref={rootRef} className={`search-select ${className}`} style={style}>
      <button
        type="button"
        ref={buttonRef}
        className="tool-select search-select-button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        title={selected ? getLabel(selected) : placeholder}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className={`search-select-value ${selected ? '' : 'is-placeholder'}`}>
          {selected ? getLabel(selected) : placeholder}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>

      {open && pos && createPortal(
        <div
          ref={popupRef}
          className="search-select-popup"
          dir={buttonRef.current ? getComputedStyle(buttonRef.current).direction : undefined}
          style={{ left: pos.left, width: pos.width, top: pos.top, bottom: pos.bottom }}
        >
          <input
            ref={inputRef}
            type="search"
            className="tool-input search-select-input"
            placeholder={searchPlaceholder}
            value={query}
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
          <ul ref={listRef} id={listId} className="search-select-list" role="listbox" aria-label={ariaLabel} style={{ maxHeight: pos.listHeight }}>
            {shown.length === 0 && <li className="search-select-empty">{noResults}</li>}
            {shown.map((item, i) => {
              const key = getKey(item);
              return (
                <li
                  key={key}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={key === value}
                  className={`search-select-option ${i === active ? 'is-active' : ''} ${key === value ? 'is-selected' : ''}`}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(item)}
                >
                  {renderOption ? renderOption(item) : getLabel(item)}
                </li>
              );
            })}
          </ul>
        </div>,
        document.body
      )}
    </div>
  );
}
