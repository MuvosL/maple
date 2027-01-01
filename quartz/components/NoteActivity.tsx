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
    // Keep the calendar useful across New Year before the first edit of the new year.
    const latest =
      activity.years.findLast(({ days }) => days.some((day) => day.inYear && day.total > 0))
        ?.year ?? activity.years.at(-1)?.year
    const multipleYears = activity.years.length > 1
    const level = (total: number) =>
      total === 0 ? 0 : total <= 100 ? 1 : total <= 500 ? 2 : total <= 2000 ? 3 : 4

    return (
      <section class="note-activity" aria-labelledby="note-activity-title">
        <div class="note-activity-heading">
          <h2 id="note-activity-title">耕耘</h2>
          {latest !== undefined && (
            <div class="note-activity-navigation" aria-label="选择年份">
              {multipleYears ? (
                <>
                  <button
                    type="button"
                    data-year-step="-1"
                    disabled={latest === activity.years[0].year}
                    aria-label="上一年"
                  >
                    ‹
                  </button>
                  <select class="note-activity-year" aria-label="年份">
                    {activity.years.map(({ year }) => (
                      <option value={year} selected={year === latest}>
                        {year}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    data-year-step="1"
                    disabled={latest === activity.years.at(-1)?.year}
                    aria-label="下一年"
                  >
                    ›
                  </button>
                </>
              ) : (
                <span class="note-activity-current-year">{latest}</span>
              )}
            </div>
          )}
        </div>
        {activity.available && latest !== undefined ? (
          <div class="note-activity-years" aria-live="polite">
            {activity.years.map((year) => {
              const weeks = Array.from({ length: year.days.length / 7 }, (_, index) =>
                year.days.slice(index * 7, index * 7 + 7),
              )
              const focusDate = year.days.filter((day) => day.inYear && !day.future).at(-1)?.date
              return (
                <div
                  class="note-activity-panel"
                  data-year={year.year}
                  hidden={year.year !== latest}
                  key={year.year}
                >
                  <div
                    class="note-activity-scroll"
                    role="region"
                    aria-label={`${year.year} 年耕耘日历，可横向滚动`}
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
                              if (!day.inYear || day.future)
                                return (
                                  <span
                                    key={day.date}
                                    class={`note-activity-cell ${day.future && day.inYear ? "future" : "outside"}`}
                                    aria-hidden="true"
                                  />
                                )
                              const date = `${Number(day.date.slice(5, 7))} 月 ${Number(day.date.slice(8))} 日`
                              const description =
                                day.total === 0
                                  ? "暂无记录"
                                  : `改动 ${day.total.toLocaleString("zh-CN")} 字`
                              return (
                                <button
                                  type="button"
                                  key={day.date}
                                  class="note-activity-cell note-activity-day"
                                  data-level={level(day.total)}
                                  data-activity-label={`${date}\n${description}`}
                                  aria-label={`${day.date}，${description}`}
                                  tabIndex={day.date === focusDate ? 0 : -1}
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
        ) : (
          <p class="note-activity-empty">尚待落笔</p>
        )}
        <div class="note-activity-tooltip" id="note-activity-tooltip" role="tooltip" hidden />
      </section>
    )
  }
  NoteActivity.css = style
  NoteActivity.afterDOMLoaded = script
  return NoteActivity
}) satisfies QuartzComponentConstructor
