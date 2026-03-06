import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Area, AreaChart } from 'recharts';
import { usePoolStore } from '../store/usePoolStore';

export default function RpmChart() {
    const { snapshot } = usePoolStore();
    const history = snapshot?.history || [];

    if (history.length === 0) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-slate-600 gap-3 border-2 border-dashed border-white/5 rounded-3xl">
                <div className="p-3 bg-white/5 rounded-full animate-pulse">
                    <AreaChart size={24} />
                </div>
                <p className="text-sm font-medium tracking-wide">Waiting for traffic data...</p>
            </div>
        );
    }

    return (
        <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={history} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                    <linearGradient id="colorRpm" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0} />
                    </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff" strokeOpacity={0.03} vertical={false} />
                <XAxis
                    dataKey="time"
                    stroke="#475569"
                    fontSize={10}
                    fontWeight={600}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={40}
                />
                <YAxis
                    stroke="#475569"
                    fontSize={10}
                    fontWeight={600}
                    tickLine={false}
                    axisLine={false}
                />
                <Tooltip
                    contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid rgba(255,255,255,0.05)',
                        borderRadius: '16px',
                        backdropFilter: 'blur(12px)',
                        boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.5)'
                    }}
                    itemStyle={{ color: '#0ea5e9', fontWeight: 600 }}
                    cursor={{ stroke: '#0ea5e9', strokeWidth: 1, strokeDasharray: '4 4' }}
                />
                <Area
                    type="monotone"
                    dataKey="rpm"
                    stroke="#0ea5e9"
                    strokeWidth={3}
                    fillOpacity={1}
                    fill="url(#colorRpm)"
                    isAnimationActive={true}
                    animationDuration={1500}
                />
            </AreaChart>
        </ResponsiveContainer>
    );
}