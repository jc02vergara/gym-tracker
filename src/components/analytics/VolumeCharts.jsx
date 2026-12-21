import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, AreaChart, Area, CartesianGrid } from 'recharts';
import { chartColors } from '../../utils/theme';

export function MonthlyVolumeChart({ data }) {
    return (
        <section className="card" style={{ padding: '1.25rem 0.5rem 0.5rem' }} aria-labelledby="stats-monthly">
            <div style={{ padding: '0 0.75rem 0.75rem' }}>
                <h2 className="card-title" id="stats-monthly">Volumen por mes</h2>
                <p className="card-sub">Últimos 6 meses, en kg</p>
            </div>
            {data.length === 0 ? (
                <p className="muted" style={{ padding: '0 0.75rem 0.75rem', margin: 0 }}>No hay datos aún.</p>
            ) : (
                <div className="chart-box" style={{ height: 200 }}>
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                            <defs>
                                <linearGradient id="colorMonth" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor={chartColors.primary} stopOpacity={0.22}/>
                                    <stop offset="100%" stopColor={chartColors.primary} stopOpacity={0}/>
                                </linearGradient>
                            </defs>
                            <CartesianGrid stroke={chartColors.grid} vertical={false} />
                            <XAxis dataKey="month" stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} dy={8} />
                            <YAxis stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} width={44} tickFormatter={(val) => (val >= 1000 ? `${Math.round(val / 1000)}k` : val)} />
                            <Tooltip
                                cursor={{ stroke: chartColors.axis, strokeWidth: 1 }}
                                content={({ active, payload }) => {
                                    if (active && payload && payload.length) {
                                        const { month, fullMonth } = payload[0].payload;
                                        return (
                                            <div className="chart-tip">
                                                <p className="chart-tip__label">{month} {fullMonth.slice(0, 4)}</p>
                                                <p className="chart-tip__value">{Math.round(payload[0].value).toLocaleString('es-ES')} kg</p>
                                            </div>
                                        );
                                    }
                                    return null;
                                }}
                            />
                            <Area type="monotone" dataKey="volume" stroke={chartColors.primary} strokeWidth={2} fillOpacity={1} fill="url(#colorMonth)" dot={{ r: 3, fill: chartColors.surface, stroke: chartColors.primary, strokeWidth: 2 }} activeDot={{ r: 5, fill: chartColors.primary, stroke: chartColors.surface, strokeWidth: 2 }} />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            )}
        </section>
    );
}

export function WeeklyDistributionChart({ data }) {
    return (
        <section className="card" style={{ padding: '1.25rem 0.5rem 0.5rem' }} aria-labelledby="stats-weekly">
            <div style={{ padding: '0 0.75rem 0.75rem' }}>
                <h2 className="card-title" id="stats-weekly">Qué días entrenas</h2>
                <p className="card-sub">Series hechas por día de la semana, en total</p>
            </div>
            <div className="chart-box" style={{ height: 180 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} margin={{ top: 4, right: 12, left: -12, bottom: 0 }}>
                        <CartesianGrid stroke={chartColors.grid} vertical={false} />
                        <XAxis dataKey="day" stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} dy={8} />
                        <YAxis stroke={chartColors.axis} fontSize={12} tickLine={false} axisLine={false} width={44} allowDecimals={false} />
                        <Tooltip
                            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
                            content={({ active, payload }) => {
                                if (active && payload && payload.length) {
                                    return (
                                        <div className="chart-tip">
                                            <p className="chart-tip__label">{payload[0].payload.day}</p>
                                            <p className="chart-tip__value">{payload[0].value} series</p>
                                        </div>
                                    );
                                }
                                return null;
                            }}
                        />
                        <Bar dataKey="sets" fill={chartColors.secondary} radius={[4, 4, 0, 0]} maxBarSize={36} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </section>
    );
}
