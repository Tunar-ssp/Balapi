import { motion } from 'framer-motion';
import classNames from 'classnames';

export default function StatCard({
    icon: Icon,
    title,
    value,
    trend,
    color = 'text-gemini-400',
    bg = 'bg-gemini-400/10',
    trendColor = 'text-slate-500'
}) {
    return (
        <motion.div
            className="glass-card p-6 group hover:border-white/10 transition-all duration-300"
            whileHover={{ scale: 1.02 }}
            transition={{ duration: 0.2 }}
        >
            <div className="flex items-center justify-between mb-4">
                <div className={classNames("p-3 rounded-xl", bg)}>
                    <Icon className={classNames("w-6 h-6", color)} />
                </div>
            </div>
            <div className="space-y-1">
                <p className="text-slate-400 text-sm font-medium">{title}</p>
                <p className="text-3xl font-bold text-white font-display">{value}</p>
                {trend && (
                    <p className={classNames("text-xs", trendColor)}>{trend}</p>
                )}
            </div>
        </motion.div>
    );
}