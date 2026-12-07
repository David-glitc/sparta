// Feather icons (react-feather) for the whole app. Import icons from here, never from an icon package directly.
import React, { forwardRef } from "react";
import type { Icon, IconProps } from "react-feather";

export type { Icon, IconProps };

export {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Award,
  BarChart2,
  Bell,
  Calendar,
  Camera,
  Check,
  CheckCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsLeft,
  ChevronsRight,
  Clock,
  Compass,
  Copy,
  CreditCard,
  DollarSign,
  Download,
  Edit2,
  Eye,
  EyeOff,
  Gift,
  Heart,
  Home,
  Info,
  Key,
  List,
  Lock,
  LogOut,
  MapPin,
  MessageCircle,
  Pause,
  Play,
  Moon,
  Plus,
  Radio,
  RefreshCw,
  Repeat,
  Search,
  Send,
  Settings,
  Share2,
  Sidebar,
  Shield,
  Sliders,
  Star,
  Sun,
  Terminal,
  Trash2,
  TrendingDown,
  TrendingUp,
  User,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "react-feather";

// Feather has no flame glyph; drawn on Feather's 24px grid, 2px round stroke, so it sits with the set.
export const Flame: Icon = forwardRef<SVGSVGElement, IconProps>(function Flame(
  { color = "currentColor", size = 24, ...rest },
  ref
) {
  return (
    <svg
      ref={ref}
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...rest}
    >
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z" />
    </svg>
  );
});
