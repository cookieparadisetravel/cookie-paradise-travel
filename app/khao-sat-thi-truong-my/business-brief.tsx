"use client";

import { useState, type FormEvent } from "react";
import { IntakeActions, IntakeChoice, IntakeProgress } from "../components/intake-steps";
import ui from "../components/qa-intake-form.module.css";

const steps = ["Thông tin của bạn", "Mục tiêu", "Hình thức chuyến đi", "Kế hoạch"] as const;
const tripStyles = ["Thuần công việc", "Công việc kết hợp du lịch", "Muốn trao đổi thêm"];

export function BusinessBrief() {
  const [prepared, setPrepared] = useState(false);
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState({ name: "", company: "", goal: "", style: "", timing: "" });
  const [error, setError] = useState("");
  const last = step === steps.length - 1;

  function move(next: number) {
    setPrepared(false);
    setError("");
    setStep(next);
  }

  function compose(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === 2) return;
    if (step === 1 && !answers.goal.trim()) {
      setError("Vui lòng cho biết mục tiêu chuyến đi của bạn.");
      return;
    }
    if (!last) { move(step + 1); return; }
    const body = ["Chào Trung,", "", "Tôi muốn trao đổi về chuyến khảo sát thị trường Mỹ.", "",
      `Họ tên: ${answers.name}`, `Doanh nghiệp / ngành hàng: ${answers.company}`,
      `Mục tiêu: ${answers.goal}`, `Hình thức: ${answers.style}`,
      `Thời gian / số người dự kiến: ${answers.timing || "Chưa xác định"}`, "", "Mong nhận được phản hồi của Trung."].join("\n");
    window.location.href = `mailto:trung@cookieparadise.co?subject=${encodeURIComponent("Trao đổi chuyến khảo sát thị trường Mỹ")}&body=${encodeURIComponent(body)}`;
    setPrepared(true);
  }

  return <form className={`${ui.shell} ${ui.compact} ${ui.form}`} onSubmit={compose} aria-labelledby="us-contact-title">
    <IntakeProgress step={step} steps={steps} vietnamese />
    {step === 0 && <>
      <h3 className={ui.title}>Kế hoạch của bạn</h3>
      <label className={ui.field}>Họ và tên
        <input required name="name" autoComplete="name" maxLength={100} pattern=".*\S.*"
          value={answers.name} onChange={e => setAnswers({ ...answers, name: e.target.value })} />
      </label>
      <label className={ui.field}>Doanh nghiệp / ngành hàng
        <input required name="company" autoComplete="organization" maxLength={160} placeholder="Ví dụ: sản xuất phân bón hữu cơ"
          value={answers.company} onChange={e => setAnswers({ ...answers, company: e.target.value })} />
      </label>
    </>}
    {step === 1 && <label className={ui.field}>
      <span className={ui.title}>Bạn muốn tìm hiểu hoặc thực hiện điều gì?</span>
      <textarea required name="goal" rows={4} maxLength={600} placeholder="Ví dụ: tìm nhà phân phối, khảo sát nhà xưởng, gặp chuyên gia..."
        value={answers.goal} onChange={e => { setError(""); setAnswers({ ...answers, goal: e.target.value }); }} />
    </label>}
    {step === 2 && <fieldset className={ui.group}>
      <legend>Hình thức chuyến đi</legend>
      <p className={ui.help}>Chọn một phương án để tiếp tục.</p>
      <div className={ui.trips}>
        {tripStyles.map(style => <IntakeChoice key={style} selected={style === answers.style}
          onChoose={() => { setAnswers({ ...answers, style }); move(3); }}>{style}</IntakeChoice>)}
      </div>
    </fieldset>}
    {last && <>
      <p className={ui.summary}><strong>{answers.name} · {answers.company}</strong><br />{answers.goal}<br />{answers.style}</p>
      <label className={ui.field}>
        <span>Thời gian / số người dự kiến <span className={ui.optional}>(nếu đã có)</span></span>
        <input name="timing" maxLength={100} placeholder="Ví dụ: tháng 9, hai người, khoảng 10 ngày"
          value={answers.timing} onChange={e => { setPrepared(false); setAnswers({ ...answers, timing: e.target.value }); }} />
      </label>
      <p className={ui.notice}>Mở ứng dụng email với thông tin đã điền sẵn. Bạn xem lại và gửi email để bắt đầu trao đổi.</p>
    </>}
    {error && <p role="alert" className={ui.error}>{error}</p>}
    <IntakeActions back={step ? () => move(step - 1) : undefined} choice={step === 2}
      label={last ? "Soạn email gửi Trung" : undefined} vietnamese />
    {prepared && <p className="us-form-status" role="status">Email đã được chuẩn bị. Nếu ứng dụng email không mở, bạn có thể gửi thông tin trực tiếp đến <a href="mailto:trung@cookieparadise.co">trung@cookieparadise.co</a>.</p>}
  </form>;
}
