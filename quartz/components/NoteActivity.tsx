import { QuartzComponent, QuartzComponentConstructor } from "./types"
import { readNoteActivity } from "../util/noteActivity"
import style from "./styles/noteActivity.scss"

export default (() => {
  const NoteActivity: QuartzComponent = ({ ctx, fileData, allFiles }) => {
    if (fileData.slug !== "index") return null

    const activity = readNoteActivity(
      ctx.argv.directory,
      allFiles.flatMap((file) => (file.filePath ? [file.filePath] : [])),
    )
    const weeks = Array.from({ length: activity.days.length / 7 }, (_, index) =>
      activity.days.slice(index * 7, index * 7 + 7),
    )
    const level = (count: number) =>
      count === 0 ? 0 : count <= 2 ? 1 : count <= 5 ? 2 : count <= 9 ? 3 : 4

    return (
      <section class="note-activity" aria-labelledby="note-activity-title">
        <div class="note-activity-heading">
          <h2 id="note-activity-title">笔记更新</h2>
          <span>最近一年 · 北京时间</span>
        </div>
        {activity.available ? (
          <p class="note-activity-summary">
            共更新 <strong>{activity.total}</strong> 篇次，留下{" "}
            <strong>{activity.activeDays}</strong> 天学习足迹
          </p>
        ) : (
          <p class="note-activity-summary">
            暂无可用的已推送记录，需要远程 main 分支和完整 Git 历史。
          </p>
        )}
        {activity.available && (
          <div
            class="note-activity-scroll"
            tabIndex={0}
            role="region"
            aria-label="最近一年笔记更新热力图，可横向滚动"
          >
            <div class="note-activity-calendar">
              <div class="note-activity-weekdays" aria-hidden="true">
                {["", "一", "", "三", "", "五", ""].map((label) => (
                  <span>{label}</span>
                ))}
              </div>
              {weeks.map((week, index) => {
                const monthStart = week.find((day) => day.date.endsWith("-01") && day.inRange)
                const month =
                  monthStart?.date.slice(5, 7) ??
                  (index === 0 ? week[6].date.slice(5, 7) : undefined)
                return (
                  <div class="note-activity-week" key={week[0].date}>
                    <span class="note-activity-month" aria-hidden="true">
                      {month ? `${Number(month)}月` : ""}
                    </span>
                    {week.map((day) => {
                      const label = `${day.date}：${day.count === 0 ? "无笔记更新" : `更新 ${day.count} 篇笔记`}`
                      return (
                        <span
                          key={day.date}
                          class={`note-activity-cell${day.inRange ? "" : " outside"}`}
                          data-level={level(day.count)}
                          title={day.inRange ? label : undefined}
                          role={day.inRange ? "img" : undefined}
                          aria-label={day.inRange ? label : undefined}
                          aria-hidden={!day.inRange || undefined}
                        />
                      )
                    })}
                  </div>
                )
              })}
            </div>
          </div>
        )}
        <div class="note-activity-footer">
          <span>按仓库提交日期统计，同篇笔记每天计一次</span>
          <div
            class="note-activity-legend"
            aria-label="颜色由浅到深：0、1至2、3至5、6至9、10篇及以上"
          >
            <span>少</span>
            {[0, 1, 2, 3, 4].map((value) => (
              <span class="note-activity-cell" data-level={value} aria-hidden="true" />
            ))}
            <span>多</span>
          </div>
        </div>
      </section>
    )
  }

  NoteActivity.css = style
  return NoteActivity
}) satisfies QuartzComponentConstructor
