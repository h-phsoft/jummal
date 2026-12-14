// =====================================================
// ملخص طرفي المحور والمحور نفسه: ثلاث بطاقات، في كل منها عنوان وسطر فرعي وأسطر (اسم وقيمة)
// يستعمله «محور السور» و«محور آيات سورة»
// =====================================================
import React from 'react';

const fmt = (n) => Number(n || 0).toLocaleString('en-US');

// boxes: [{key: 'left' | 'axis' | 'right', title, sub, lines: [{label, value}]}]
export default function AxisSides({ boxes }) {
  return (
    <div className="axis-sides">
      {boxes.map(b => (
        <div key={b.key} className={`axis-side axis-side-${b.key}`}>
          <div className="axis-side-title">{b.title}</div>
          {b.sub && <div className="axis-side-sub">{b.sub}</div>}
          {b.lines.map(line => (
            <div key={line.label} className="axis-side-line"><span>{line.label}</span><strong>{fmt(line.value)}</strong></div>
          ))}
        </div>
      ))}
    </div>
  );
}
