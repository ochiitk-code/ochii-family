type P = { size?: number };
const base = (size: number) => ({ width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true });

export const HomeIcon = ({ size = 22 }: P) => (<svg {...base(size)}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>);
export const CalendarIcon = ({ size = 22 }: P) => (<svg {...base(size)}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>);
export const TodoIcon = ({ size = 22 }: P) => (<svg {...base(size)}><rect x="3" y="3" width="18" height="18" rx="3" /><path d="M8 12l3 3 5-6" /></svg>);
export const CartIcon = ({ size = 22 }: P) => (<svg {...base(size)}><path d="M3 4h2l2.4 11h10.2L20 8H6.2" /><circle cx="9" cy="19.5" r="1.5" /><circle cx="17" cy="19.5" r="1.5" /></svg>);
export const HeartIcon = ({ size = 22 }: P) => (<svg {...base(size)}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>);
export const GearIcon = ({ size = 22 }: P) => (<svg {...base(size)}><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="8" /></svg>);
export const PlusIcon = ({ size = 18 }: P) => (<svg {...base(size)} strokeWidth={2.2}><path d="M12 5v14M5 12h14" /></svg>);
export const CheckIcon = ({ size = 16 }: P) => (<svg {...base(size)} strokeWidth={3}><path d="M5 12l5 5 9-10" /></svg>);
export const ChevronLeft = ({ size = 20 }: P) => (<svg {...base(size)}><path d="M15 5l-7 7 7 7" /></svg>);
export const ChevronRight = ({ size = 20 }: P) => (<svg {...base(size)}><path d="M9 5l7 7-7 7" /></svg>);
export const BowlIcon = ({ size = 22 }: P) => (<svg {...base(size)}><path d="M3 11h18a9 9 0 0 1-18 0z" /><path d="M8 7c0-1.5 1-2 1-3.5M12 7c0-1.5 1-2 1-3.5M16 7c0-1.5 1-2 1-3.5" /></svg>);
export const SparkIcon = ({ size = 18 }: P) => (<svg {...base(size)} strokeWidth={2}><path d="M12 3l1.8 4.2L18 9l-4.2 1.8L12 15l-1.8-4.2L6 9l4.2-1.8z" /><path d="M19 15l.8 1.7 1.7.8-1.7.8L19 20l-.8-1.7-1.7-.8 1.7-.8z" /></svg>);
export const TvIcon = ({ size = 22 }: P) => (<svg {...base(size)}><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M8 3l4 3 4-3M10 10v6l5-3z" /></svg>);
