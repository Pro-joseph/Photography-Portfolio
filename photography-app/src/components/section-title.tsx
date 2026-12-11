type SectionTitleProps = {
  eyebrow: string;
  title: string;
  detail?: string;
};

export function SectionTitle({ eyebrow, title, detail }: SectionTitleProps) {
  return (
    <div className="section-title">
      <p className="eyebrow">{eyebrow}</p>
      <div className="section-title-row">
        <h2>{title}</h2>
        {detail ? <p className="section-detail">{detail}</p> : null}
      </div>
    </div>
  );
}
