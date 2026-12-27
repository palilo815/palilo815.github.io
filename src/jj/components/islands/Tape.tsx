import type { Status } from "../../lib/stores";

const CLS: Record<Status, string> = {
  0: "tape-unknown",
  1: "tape-learning",
  2: "tape-mastered",
};

/** 벨트 그랄(테이프) 모양의 숙련도 표시 */
export function Tape({
  status,
  size = "md",
}: {
  status: Status;
  size?: "sm" | "md";
}) {
  return (
    <span className={`tape tape-${size}`} aria-hidden>
      <i className={CLS[status]} />
      <i className={status === 2 ? CLS[2] : CLS[0]} />
    </span>
  );
}
