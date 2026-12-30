import { useEffect, useState } from "react";
import { useStore } from "@nanostores/react";
import type { Course } from "../../lib/types";
import { stepKey, stepsOf } from "../../lib/course";
import {
  $activeStep,
  $progress,
  STATUS_LABEL,
  setNote,
  setStatus,
  type Status,
} from "../../lib/stores";
import { Tape } from "./Tape";

function youtubeEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    let id = "";
    if (u.hostname === "youtu.be") id = u.pathname.slice(1);
    else if (u.hostname.endsWith("youtube.com")) {
      id =
        u.searchParams.get("v") ??
        u.pathname.match(/\/(shorts|embed|live)\/([^/?]+)/)?.[2] ??
        "";
    }
    if (!id) return null;
    const t = u.searchParams.get("t") ?? u.searchParams.get("start");
    const start = t ? `?start=${parseInt(t, 10)}` : "";
    return `https://www.youtube-nocookie.com/embed/${id}${start}`;
  } catch {
    return null;
  }
}

/** 할 일·다른 코스 상세 패널 아일랜드 (client:only="react"). 플로우차트·목록·검색 어디서 열어도 $activeStep 로 연결된다. */
export default function StepDrawerIsland({ course }: { course: Course }) {
  const stepId = useStore($activeStep);
  if (!stepId) return null;
  if (course.nodes[stepId]?.type === "link")
    return (
      <LinkDrawer
        course={course}
        linkId={stepId}
        onClose={() => $activeStep.set(null)}
      />
    );
  return (
    <StepDrawer
      course={course}
      stepId={stepId}
      onClose={() => $activeStep.set(null)}
      onNavigate={id => $activeStep.set(id)}
    />
  );
}

/** 이 노드로 들어오는 화살표의 조건 */
const whensInto = (course: Course, id: string) =>
  course.flow.flatMap(([, to, when]) => (to === id && when ? [when] : []));

function WhenChips({ title, whens }: { title: string; whens: string[] }) {
  if (!whens.length) return null;
  return (
    <section>
      <h3>{title}</h3>
      <ul className="chips">
        {whens.map(w => (
          <li key={w} className="chip chip-cond">
            {w}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** 다른 코스 설명. 내용은 이동할 코스와 할 일에서 가져온다 (lib/data.ts) */
function LinkDrawer({
  course,
  linkId,
  onClose,
}: {
  course: Course;
  linkId: string;
  onClose: () => void;
}) {
  const n = course.nodes[linkId];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <aside className="drawer" aria-label={n.label}>
      <header className="drawer-head">
        <div className="drawer-eyebrow">
          <span className={`tone-dot tone-${n.toColor}`} />
          다른 코스
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="닫기">
          ✕
        </button>
      </header>

      <div className="drawer-body">
        <h2 className="drawer-title">{n.label}</h2>
        <WhenChips title="언제 가나" whens={whensInto(course, linkId)} />
        <section>
          <h3>이동할 코스</h3>
          <p className="dest-name">{n.toTitle}</p>
          {n.toSummary && <p className="dest-desc">{n.toSummary}</p>}
        </section>
        {n.toStep && (
          <section>
            <h3>거기서 할 일</h3>
            <p className="dest-name">{n.toStep.label}</p>
            {n.toStep.desc && <p className="dest-desc">{n.toStep.desc}</p>}
          </section>
        )}
      </div>

      <footer className="drawer-foot">
        <a className="btn btn-primary" href={n.href}>
          {n.toTitle} 코스로 이동 ↗
        </a>
      </footer>
    </aside>
  );
}

/** 명령어 한 줄 + 복사 버튼 */
function Command({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      /* 클립보드 권한이 없으면 무시 */
    }
  };
  return (
    <pre className="cmd">
      <code>{text}</code>
      <button className="cmd-copy" onClick={copy} aria-label="명령어 복사">
        {copied ? "복사됨" : "복사"}
      </button>
    </pre>
  );
}

type Props = {
  course: Course;
  stepId: string;
  onClose: () => void;
  onNavigate: (id: string) => void;
};

function StepDrawer({ course, stepId, onClose, onNavigate }: Props) {
  const color = course.color;
  const progress = useStore($progress);
  const list = stepsOf(course);
  const idx = list.findIndex(t => t.id === stepId);
  const step = list[idx];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "TEXTAREA") return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && list[idx + 1]) onNavigate(list[idx + 1].id);
      if (e.key === "ArrowLeft" && list[idx - 1]) onNavigate(list[idx - 1].id);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [idx, list, onClose, onNavigate]);

  if (!step) return null;
  const key = stepKey(course.id, stepId);
  const status = progress.status[key] ?? 0;
  const embed = step.node.video ? youtubeEmbed(step.node.video) : null;

  // 이 단계로 이어지는 조건 / 이 단계 다음
  const incoming = whensInto(course, stepId);
  const outgoing = course.flow
    .filter(([from]) => from === stepId)
    .map(([, to, when]) => ({
      to,
      when,
      label: course.nodes[to]?.label,
      isStep: course.nodes[to]?.type === "step",
      href: course.nodes[to]?.href,
    }));

  return (
    <aside className="drawer" aria-label={step.node.label}>
      <header className="drawer-head">
        <div className="drawer-eyebrow">
          <span className={`tone-dot tone-${color}`} />할 일 {step.num} /{" "}
          {list.length}
        </div>
        <button className="icon-btn" onClick={onClose} aria-label="닫기">
          ✕
        </button>
      </header>

      <div className="drawer-body">
        <h2 className="drawer-title">{step.node.label}</h2>

        <div className="status-seg" role="radiogroup" aria-label="진행 상태">
          {([0, 1, 2] as Status[]).map(s => (
            <button
              key={s}
              role="radio"
              aria-checked={status === s}
              className={status === s ? "on" : ""}
              onClick={() => setStatus(key, s)}
            >
              <Tape status={s} size="sm" />
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>

        <WhenChips title="언제 하나" whens={incoming} />

        {step.node.desc && <p className="drawer-desc">{step.node.desc}</p>}

        {step.node.commands?.length ? (
          <section>
            <h3>명령어 · 설정</h3>
            <div className="cmds">
              {step.node.commands.map(c => (
                <Command key={c} text={c} />
              ))}
            </div>
          </section>
        ) : null}

        {step.node.points?.length ? (
          <section>
            <h3>체크리스트</h3>
            <ul className="points">
              {step.node.points.map(p => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {step.node.warnings?.length ? (
          <section>
            <h3>주의할 점</h3>
            <ul className="points points-bad">
              {step.node.warnings.map(p => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </section>
        ) : null}

        {step.node.links?.length ? (
          <section>
            <h3>참고 링크</h3>
            <ul className="refs">
              {step.node.links.map(l => (
                <li key={l.url}>
                  <a href={l.url} target="_blank" rel="noreferrer">
                    {l.label} ↗
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {embed ? (
          <div className="video">
            <iframe
              src={embed}
              title={step.node.label}
              allow="encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : step.node.video ? (
          <a
            className="video-link"
            href={step.node.video}
            target="_blank"
            rel="noreferrer"
          >
            ▶ 영상 열기
          </a>
        ) : null}

        {outgoing.length > 0 && (
          <section>
            <h3>다음</h3>
            <ul className="next-list">
              {outgoing.map(o => (
                <li key={o.to + (o.when ?? "")}>
                  {o.when && <span className="next-when">{o.when}</span>}
                  {o.isStep ? (
                    <button className="link" onClick={() => onNavigate(o.to)}>
                      → {o.label}
                    </button>
                  ) : o.href ? (
                    <a className="link" href={o.href}>
                      ↗ {o.label}
                    </a>
                  ) : (
                    <span className="next-pos">→ {o.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        <section>
          <h3>내 메모</h3>
          <textarea
            className="note"
            placeholder="막혔던 부분, 버전 정보, 내 환경에서 달랐던 점…"
            value={progress.notes[key] ?? ""}
            onChange={e => setNote(key, e.target.value)}
          />
        </section>
      </div>

      <footer className="drawer-foot">
        <button
          className="btn"
          disabled={!list[idx - 1]}
          onClick={() => onNavigate(list[idx - 1].id)}
        >
          ← 이전
        </button>
        <button
          className="btn"
          disabled={!list[idx + 1]}
          onClick={() => onNavigate(list[idx + 1].id)}
        >
          다음 →
        </button>
      </footer>
    </aside>
  );
}
