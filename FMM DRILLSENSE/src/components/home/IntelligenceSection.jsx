import { DepthTimeChart, TrajectoryChart, ChannelStrip } from "@/components/home/IllustrativeCharts";
import { useRevealOnce } from "@/components/home/useHomeMotion";

export default function IntelligenceSection() {
  const [ref, visible] = useRevealOnce({ threshold: 0.3 });
  return (
    <section className="ds-section" aria-labelledby="ds-intel-title">
      <div className="ds-shell ds-intel__layout">
        <div className="ds-intel__copy">
          <p className="ds-eyebrow">Drilling intelligence</p>
          <h2 id="ds-intel-title" className="ds-h2">Read the well the way engineers do.</h2>
          <p className="ds-body">
            Depth against time shows where the hours went. The trajectory shows where the bit is heading. Surface channels show what the well is doing right now. DrillSense puts the three in front of the same people.
          </p>
        </div>
        <figure ref={ref} className="ds-intel__figure">
          <div className="ds-intel__plots">
            <div className="ds-plot">
              <p className="ds-plot__title">Depth vs time</p>
              <DepthTimeChart animate={visible} />
            </div>
            <div className="ds-plot">
              <p className="ds-plot__title">Trajectory</p>
              <TrajectoryChart />
            </div>
          </div>
          <div className="ds-plot">
            <p className="ds-plot__title">Surface channels</p>
            <ChannelStrip />
          </div>
          <figcaption className="ds-illustrative">Illustrative preview · example values, not live or customer data</figcaption>
        </figure>
      </div>
    </section>
  );
}
