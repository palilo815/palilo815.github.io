import { Handle, Position, type NodeProps } from "@xyflow/react";
import { useStore } from "@nanostores/react";
import type { FlowNode } from "../../lib/graph";
import { stepKey } from "../../lib/course";
import { $progress } from "../../lib/stores";
import { useCourse } from "./CourseContext";
import { Tape } from "./Tape";

function Handles() {
  return (
    <>
      <Handle type="target" position={Position.Top} />
      <Handle type="source" position={Position.Bottom} />
    </>
  );
}

const stateCls = (d: FlowNode["data"]) =>
  `${d.dim ? " is-dim" : ""}${d.focus ? " is-focus" : ""}`;

export function StateNode({ data }: NodeProps<FlowNode>) {
  return (
    <div className={`fnode fnode-state${stateCls(data)}`}>
      <Handles />
      <span className="fnode-eyebrow">상태</span>
      <span className="fnode-label">{data.label}</span>
    </div>
  );
}

export function StepNode({ data }: NodeProps<FlowNode>) {
  const { courseId, color } = useCourse();
  const { status } = useStore($progress);
  const s = status[stepKey(courseId, data.stepId!)] ?? 0;
  return (
    <div
      className={`fnode fnode-step belt-weave${stateCls(data)}`}
      title="클릭해서 상세 보기"
    >
      <Handles />
      <span className="fnode-num">{data.num}</span>
      <span className="fnode-label">{data.label}</span>
      <span className={`belt-bar tone-${color}`}>
        <Tape status={s} size="sm" />
      </span>
    </div>
  );
}

/** 다른 코스로 가는 링크 노드 — 진짜 <a>라서 가운데 클릭/Ctrl+클릭으로 새 탭도 된다 */
export function LinkNode({ data }: NodeProps<FlowNode>) {
  return (
    <a
      className={`fnode fnode-link${stateCls(data)}`}
      href={data.href}
      title={`${data.toTitle} 코스로 이동`}
    >
      <Handles />
      <span className="fnode-link-text">
        <span className="fnode-eyebrow">{data.toTitle}</span>
        <span className="fnode-label">{data.label}</span>
      </span>
      <span className="fnode-link-icon" aria-hidden="true">
        ↗
      </span>
    </a>
  );
}

export function ConditionNode({ data }: NodeProps<FlowNode>) {
  return (
    <div className={`fnode fnode-condition${stateCls(data)}`}>
      <Handles />
      <span className="fnode-label">{data.label}</span>
    </div>
  );
}

/** 순환 연결을 끊어 표시하는 참조 노드 — 클릭하면 원래 노드로 이동 */
export function RefNode({ data }: NodeProps<FlowNode>) {
  return (
    <div
      className={`fnode fnode-ref${stateCls(data)}`}
      title="클릭하면 해당 위치로 이동"
    >
      <Handles />
      <span className="fnode-ref-icon">↩</span>
      <span className="fnode-label">{data.label}</span>
    </div>
  );
}

export const nodeTypes = {
  state: StateNode,
  step: StepNode,
  link: LinkNode,
  condition: ConditionNode,
  ref: RefNode,
};
