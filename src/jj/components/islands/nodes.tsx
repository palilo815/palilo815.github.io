import {
  BaseEdge,
  Handle,
  Position,
  type EdgeProps,
  type NodeProps,
} from "@xyflow/react";
import { useStore } from "@nanostores/react";
import type { FlowEdge, FlowNode } from "../../lib/graph";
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

/** 다른 코스로 가는 노드 — 누르면 설명, 오른쪽 화살표(진짜 <a>)를 누르면 그 코스로 이동 */
export function LinkNode({ data }: NodeProps<FlowNode>) {
  const go = `${data.toTitle} 코스로 이동`;
  return (
    <div
      className={`fnode fnode-link tone-${data.toColor}${stateCls(data)}`}
      title="클릭해서 설명 보기"
    >
      <Handles />
      <span className="fnode-link-text">
        <span className="fnode-eyebrow">{data.toTitle}</span>
        <span className="fnode-label">{data.label}</span>
      </span>
      <a
        className="fnode-link-go"
        href={data.href}
        title={go}
        aria-label={go}
        onClick={e => e.stopPropagation()}
      >
        ↗
      </a>
    </div>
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

/** 경로는 lib/route.ts가 미리 계산해 둔다 */
export function RoutedEdge({ id, data, markerEnd }: EdgeProps<FlowEdge>) {
  return <BaseEdge id={id} path={data!.path} markerEnd={markerEnd} />;
}

export const edgeTypes = { routed: RoutedEdge };
