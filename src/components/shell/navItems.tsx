import { Brain, CalendarCheck, CalendarDays, Coins, LifeBuoy, MoonStar, ShieldCheck, ListChecks, BarChart3, BookMarked, BookOpen, Compass, Home, Info, NotebookPen, Settings, Sparkles, Timer, Wallet, BookHeart, Users, HeartPulse, LayoutGrid, Monitor } from 'lucide-react';
import { NavItem } from './AppSidebar';

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'হোম ড্যাশবোর্ড', icon: <Home className="w-4 h-4" /> },
  { id: 'features', label: 'ফিচার সমূহ', icon: <LayoutGrid className="w-4 h-4" /> },
  { id: 'myday', label: 'আমার দিন', icon: <CalendarCheck className="w-4 h-4" /> },
  { id: 'calendar', label: 'ক্যালেন্ডার', icon: <CalendarDays className="w-4 h-4" /> },
  { id: 'zakat', label: 'যাকাত ও সদকা', icon: <Coins className="w-4 h-4" /> },
  { id: 'ledger', label: 'আয়-ব্যয় খাতা', icon: <Wallet className="w-4 h-4" /> },
  { id: 'journal', label: 'ডায়েরি', icon: <BookHeart className="w-4 h-4" /> },
  { id: 'household', label: 'পরিবার ও ঘর', icon: <Users className="w-4 h-4" /> },
  { id: 'health', label: 'স্বাস্থ্য-অভ্যাস', icon: <HeartPulse className="w-4 h-4" /> },
  { id: 'wallpaper', label: 'ওয়ালপেপার', icon: <Monitor className="w-4 h-4" /> },
  { id: 'library', label: 'দোয়া ও তাহকীক', icon: <BookOpen className="w-4 h-4" /> },
  { id: 'quran', label: 'কুরআন ও খতম', icon: <BookMarked className="w-4 h-4" /> },
  { id: 'salah', label: 'নামাজ ও কিবলা', icon: <Compass className="w-4 h-4" /> },
  { id: 'amal', label: 'আমল ও মুহাসাবাহ', icon: <Sparkles className="w-4 h-4" /> },
  { id: 'revision', label: 'মুখস্থ রিভিশন', icon: <Brain className="w-4 h-4" /> },
  { id: 'situations', label: 'পরিস্থিতি অনুযায়ী দোয়া', icon: <LifeBuoy className="w-4 h-4" /> },
  { id: 'ruqyah', label: 'রুকইয়াহ শারইয়াহ', icon: <ShieldCheck className="w-4 h-4" /> },
  { id: 'ramadan', label: 'রমজান মোড', icon: <MoonStar className="w-4 h-4" /> },
  { id: 'lists', label: 'আমার তালিকা ও গাইডেড পাঠ', icon: <ListChecks className="w-4 h-4" /> },
  { id: 'life', label: 'ফোকাস, যাকাত ও ওসিয়ত', icon: <Timer className="w-4 h-4" /> },
  { id: 'notes', label: 'নোটবুক', icon: <NotebookPen className="w-4 h-4" /> },
  { id: 'reports', label: 'টু-ডু, রিপোর্ট ও ব্যাকআপ', icon: <BarChart3 className="w-4 h-4" /> },
  { id: 'settings', label: 'সেটিংস ও ফন্ট স্টুডিও', icon: <Settings className="w-4 h-4" /> },
  { id: 'about', label: 'পরিচিতি ও ডোনেট', icon: <Info className="w-4 h-4" /> },
];
