import { useState } from 'react';
import { ChevronRight, Minus, Plus, RotateCcw } from 'lucide-react';

export interface MindMapBranch {
  id?: string;
  label: string;
  sublabel?: string;
  badge?: string;
  nodeId?: string; // If clickable to jump to a subsection
  weakCount?: number;
  mastered?: boolean;
  children?: MindMapBranch[];
}

interface MindMapCanvasProps {
  root: MindMapBranch;
  onSelectNode?: (nodeId: string) => void;
  activeNodeId?: string;
  compact?: boolean;
}

const LEVEL_STYLES: Record<
  number,
  { bg: string; border: string; text: string; fontWeight: number; fontSize: string }
> = {
  0: {
    bg: 'var(--accent)',
    border: 'var(--accent)',
    text: '#FFFFFF',
    fontWeight: 700,
    fontSize: '14px',
  },
  1: {
    bg: 'var(--accent-soft)',
    border: 'var(--accent)',
    text: 'var(--accent)',
    fontWeight: 600,
    fontSize: '13px',
  },
  2: {
    bg: 'var(--bg-surface)',
    border: 'var(--border-strong)',
    text: 'var(--ink)',
    fontWeight: 500,
    fontSize: '12.5px',
  },
  3: {
    bg: 'var(--bg-paper)',
    border: 'var(--border)',
    text: 'var(--ink-secondary)',
    fontWeight: 400,
    fontSize: '12px',
  },
};

const BADGE_COLORS: Record<string, { bg: string; fg: string }> = {
  定性: { bg: 'var(--danger-soft)', fg: 'var(--highlight-red)' },
  高频: { bg: 'var(--danger-soft)', fg: 'var(--highlight-red)' },
  概念: { bg: 'var(--accent-soft)', fg: 'var(--accent)' },
  机制: { bg: 'var(--success-soft)', fg: 'var(--success)' },
  时间: { bg: 'var(--amber-soft)', fg: 'var(--amber)' },
  为什么: { bg: 'var(--accent-soft)', fg: 'var(--accent)' },
  是什么: { bg: 'var(--danger-soft)', fg: 'var(--highlight-red)' },
  怎么做: { bg: 'var(--success-soft)', fg: 'var(--success)' },
  团结谁: { bg: 'var(--amber-soft)', fg: 'var(--amber)' },
};

function TreeBranch({
  node,
  depth,
  collapsedMap,
  onToggleCollapse,
  onSelectNode,
  activeNodeId,
  pathKey,
}: {
  node: MindMapBranch;
  depth: number;
  collapsedMap: Record<string, boolean>;
  onToggleCollapse: (key: string) => void;
  onSelectNode?: (nodeId: string) => void;
  activeNodeId?: string;
  pathKey: string;
}) {
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const isCollapsed = !!collapsedMap[pathKey];
  const st = LEVEL_STYLES[Math.min(depth, 3)];
  const isActive = Boolean(node.nodeId && node.nodeId === activeNodeId);
  const badgeStyle = node.badge ? BADGE_COLORS[node.badge] || { bg: 'var(--bg-subtle)', fg: 'var(--ink-muted)' } : null;

  return (
    <div className="flex items-center">
      {/* Node Pill */}
      <div className="flex items-center shrink-0">
        <div
          onClick={() => {
            if (node.nodeId && onSelectNode) {
              onSelectNode(node.nodeId);
            } else if (hasChildren) {
              onToggleCollapse(pathKey);
            }
          }}
          className={`rounded-lg px-3 py-1.5 transition-all select-none flex items-center gap-1.5 ${
            node.nodeId && onSelectNode
              ? 'cursor-pointer hover:brightness-95'
              : hasChildren
              ? 'cursor-pointer'
              : ''
          }`}
          style={{
            backgroundColor: isActive ? 'var(--accent)' : st.bg,
            border: `1.5px solid ${isActive ? 'var(--accent)' : st.border}`,
            color: isActive ? '#FFFFFF' : st.text,
            fontWeight: st.fontWeight,
            fontSize: st.fontSize,
            maxWidth: depth === 0 ? '210px' : depth === 1 ? '230px' : depth === 2 ? '240px' : '220px',
            lineHeight: 1.4,
            boxShadow: depth <= 1 ? '0 1px 3px rgba(0,0,0,0.06)' : 'none',
          }}
        >
          {node.badge && badgeStyle && (
            <span
              className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0"
              style={{
                backgroundColor: isActive ? 'rgba(255,255,255,0.2)' : badgeStyle.bg,
                color: isActive ? '#FFFFFF' : badgeStyle.fg,
              }}
            >
              {node.badge}
            </span>
          )}
          <span className="whitespace-normal break-words">{node.label}</span>
          {node.sublabel && (
            <span
              className="text-[10px] tabular-nums shrink-0 opacity-75"
            >
              {node.sublabel}
            </span>
          )}
          {typeof node.weakCount === 'number' && node.weakCount > 0 && (
            <span
              className="text-[10px] font-semibold px-1.5 rounded-full tabular-nums shrink-0"
              style={{
                backgroundColor: isActive ? '#FFFFFF' : 'var(--danger-soft)',
                color: 'var(--highlight-red)',
              }}
            >
              错{node.weakCount}
            </span>
          )}
        </div>

        {/* Collapse / Expand toggle button */}
        {hasChildren && depth >= 1 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(pathKey);
            }}
            className="w-4 h-4 -ml-2 z-10 rounded-full flex items-center justify-center text-[10px] cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-strong)',
              color: 'var(--ink-muted)',
            }}
            title={isCollapsed ? '展开分支' : '收起分支'}
          >
            {isCollapsed ? '+' : '−'}
          </button>
        )}
      </div>

      {/* True Curved Branch Connectors + Children */}
      {hasChildren && !isCollapsed && (
        <div className="flex items-center">
          {/* Horizontal stem out of parent */}
          <div
            className="w-5 shrink-0"
            style={{ height: '1.5px', backgroundColor: 'var(--branch-line)' }}
          />
          <div className="flex flex-col">
            {node.children!.map((child, idx) => {
              const total = node.children!.length;
              const isFirst = idx === 0;
              const isLast = idx === total - 1;
              const isOnly = total === 1;

              return (
                <div key={`${pathKey}-${idx}`} className="flex items-center relative py-1.5">
                  {/* Vertical spine connector */}
                  {!isOnly && (
                    <div
                      className="absolute left-0"
                      style={{
                        width: '1.5px',
                        backgroundColor: 'var(--branch-line)',
                        top: isFirst ? '50%' : 0,
                        bottom: isLast ? '50%' : 0,
                      }}
                    />
                  )}
                  {/* Horizontal curved branch arm into child */}
                  <svg
                    width="22"
                    height="18"
                    viewBox="0 0 22 18"
                    className="shrink-0 overflow-visible"
                    aria-hidden="true"
                  >
                    <path
                      d={
                        isOnly
                          ? 'M 0 9 L 22 9'
                          : isFirst
                          ? 'M 0 14 Q 0 9, 8 9 L 22 9'
                          : isLast
                          ? 'M 0 4 Q 0 9, 8 9 L 22 9'
                          : 'M 0 9 L 22 9'
                      }
                      fill="none"
                      stroke="var(--branch-line)"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <TreeBranch
                    node={child}
                    depth={depth + 1}
                    collapsedMap={collapsedMap}
                    onToggleCollapse={onToggleCollapse}
                    onSelectNode={onSelectNode}
                    activeNodeId={activeNodeId}
                    pathKey={`${pathKey}-${idx}`}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export function MindMapCanvas({
  root,
  onSelectNode,
  activeNodeId,
  compact = false,
}: MindMapCanvasProps) {
  const [zoom, setZoom] = useState(1);
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});

  const handleToggle = (key: string) => {
    setCollapsedMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border)',
      }}
    >
      {/* Subtle toolbar */}
      <div
        className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderBottom: '1px solid var(--border)',
          color: 'var(--ink-muted)',
        }}
      >
        <span className="inline-flex items-center gap-1">
          <ChevronRight className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          {onSelectNode ? '点击任意小节节点直接进入该目精讲，点加减号可折叠分支' : '本目知识逻辑树，点加减号可折叠分支'}
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.1).toFixed(2))))}
            className="p-1 rounded cursor-pointer hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            title="缩小"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="tabular-nums w-10 text-center">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
            className="p-1 rounded cursor-pointer hover:opacity-80"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            title="放大"
          >
            <Plus className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setCollapsedMap({});
            }}
            className="p-1 rounded cursor-pointer hover:opacity-80 ml-0.5"
            style={{ backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border)' }}
            title="重置视图"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Horizontally scrollable Mind Map canvas */}
      <div className={`overflow-x-auto ${compact ? 'p-4' : 'p-5 sm:p-6'}`}>
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
            width: 'max-content',
          }}
        >
          <TreeBranch
            node={root}
            depth={0}
            collapsedMap={collapsedMap}
            onToggleCollapse={handleToggle}
            onSelectNode={onSelectNode}
            activeNodeId={activeNodeId}
            pathKey="root"
          />
        </div>
      </div>
    </div>
  );
}
