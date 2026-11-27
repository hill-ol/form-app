import {
    Chart,
    BarController,
    LineController,
    ScatterController,
    CategoryScale,
    LinearScale,
    BarElement,
    LineElement,
    PointElement,
    Legend,
    Tooltip,
    Filler,
} from 'chart.js'

let registered = false

// Registers only what the app's 5 progress charts actually use (bar/line/
// scatter — no pie, radar, etc.), once, instead of each chart independently
// registering the full `registerables` set on every mount.
export function getChart() {
    if (!registered) {
        Chart.register(
            BarController,
            LineController,
            ScatterController,
            CategoryScale,
            LinearScale,
            BarElement,
            LineElement,
            PointElement,
            Legend,
            Tooltip,
            Filler,
        )
        registered = true
    }
    return Chart
}
