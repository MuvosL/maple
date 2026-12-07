import { QuartzComponent, QuartzComponentConstructor } from "./types"
import { readNoteActivity } from "../util/noteActivity"
import style from "./styles/noteActivity.scss"
// @ts-ignore
import script from "./scripts/noteActivity.inline"

export default (() => {
  const NoteActivity: QuartzComponent = ({ ctx, fileData, allFiles }) => {
    if (fileData.slug !== "index") return null
    const activity = readNoteActivity(
      ctx.argv.directory,
      allFiles.flatMap((file) => (file.filePath ? [file.filePath] : [])),
    )
    const latest = activity.years.at(-1)?.year
    const level = (total: number) =>
      total === 0 ? 0 : total <= 100 ? 1 : total <= 500 ? 2 : total <= 2000 ? 3 : 4
    const number = (value: number) => value.toLocaleString("zh-CN")

    return (
      <section class="note-activity" aria-labelledby="note-activity-title">
        <div class="note-activity-heading">
          <h2 id="note-activity-title">笔记更新</h2>
          <span>文字改动 · 北京时间</span>
        </div>
        {activity.available && latest !== undefined ? (
          <>
            <div class="note-activity-navigation" aria-label="选择热力图年份">
              <button
                type="button"
                data-year-step="-1"
                disabled={activity.years.length < 2}
                aria-label="上一年"
              >
                ←
              </button>
              <label>
                <span class="note-activity-sr-only">年份</span>
                <select class="note-activity-year" aria-label="热力图年份">
                  {activity.years.map(({ year }) => (
                    <option value={year} selected={year === latest}>
                      {year} 年
                    </option>
                  ))}
                </select>
              </label>
              <button type="button" data-year-step="1" disabled aria-label="下一年">
                →
              </button>
            </div>
            <div class="note-activity-years" aria-live="polite">
              {activity.years.map((year) => {
                const weeks = Array.from({ length: year.days.length / 7 }, (_, index) =>
                  year.days.slice(index * 7, index * 7 + 7),
                )
                return (
                  <div
                    class="note-activity-panel"
                    data-year={year.year}
                    hidden={year.year !== latest}
                    key={year.year}
                  >
                    <p class="note-activity-summary">
                      <strong>{year.year}</strong> 年共改动 <strong>{number(year.total)}</strong>{" "}
                      字，活跃 <strong>{year.activeDays}</strong> 天
                      <span class="note-activity-breakdown">
                        新增 {number(year.added)} · 删除 {number(year.deleted)}
                      </span>
                    </p>
                    <div
                      class="note-activity-scroll"
                      tabIndex={0}
                      role="region"
                      aria-label={`${year.year} 年笔记更新热力图，可横向滚动`}
                    >
                      <div class="note-activity-calendar">
                        <div class="note-activity-weekdays" aria-hidden="true">
                          {["", "一", "", "三", "", "五", ""].map((label) => (
                            <span>{label}</span>
                          ))}
                        </div>
                        {weeks.map((week) => {
                          const month = week
                            .find((day) => day.inYear && day.date.endsWith("-01"))
                            ?.date.slice(5, 7)
                          return (
                            <div class="note-activity-week" key={week[0].date}>
                              <span class="note-activity-month" aria-hidden="true">
                                {month ? `${Number(month)}月` : ""}
                              </span>
                              {week.map((day) => {
                                const label = `${day.date}：${day.future ? "尚未到来" : day.total === 0 ? "无文字改动" : `改动 ${number(day.total)} 字（新增 ${number(day.added)}，删除 ${number(day.deleted)}）`}`
                                return (
                                  <span
                                    key={day.date}
                                    class={`note-activity-cell${!day.inYear ? " outside" : day.future ? " future" : ""}`}
                                    data-level={level(day.total)}
                                    title={day.inYear ? label : undefined}
                                    role={day.inYear ? "img" : undefined}
                                    aria-label={day.inYear ? label : undefined}
                                    aria-hidden={!day.inYear || undefined}
                                  />
                                )
                              })}
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
            <noscript>启用 JavaScript 后可切换历史年份。</noscript>
          </>
        ) : (
          <p class="note-activity-summary">
            暂无可用的已推送记录，需要远程 main 分支和完整 Git 历史。
          </p>
        )}
        <div class="note-activity-footer">
          <span title="按 Markdown 源文非空白字符统计，包含代码和标记；同一天多次提交累计。">
            新增＋删除字数 · 同日提交累计
          </span>
          <div
            class="note-activity-legend"
            aria-label="颜色由浅到深：0、1至100、101至500、501至2000、2001字及以上"
          >
            <span>少</span>
            {["0 字", "1—100 字", "101—500 字", "501—2000 字", "2001 字及以上"].map(
              (label, value) => (
                <span
                  class="note-activity-cell"
                  data-level={value}
                  title={label}
                  aria-hidden="true"
                />
              ),
            )}
            <span>多</span>
          </div>
        </div>
      </section>
    )
  }
  NoteActivity.css = style
  NoteActivity.afterDOMLoaded = script
  return NoteActivity
}) satisfies QuartzComponentConstructor
