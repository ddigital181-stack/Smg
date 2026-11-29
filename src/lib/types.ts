export type User = {
  id: number;
  publicId: string;
  fullName: string;
  phone: string;
  email: string | null;
  country: string;
  role: 'user' | 'admin';
  vipLevel: number;
  referralCode: string;
  totalInvested: number;
  teamSize: number;
  createdAt: string;
  wallet: WalletCore;
};

export type WalletCore = {
  balance: number;
  totalDeposited: number;
  totalWithdrawn: number;
  totalEarnings: number;
  energy: number;
};

export type Wallet = WalletCore & {
  todayEarnings: number;
  activeMachines: number;
};

export type VipInfo = {
  level: number;
  label: string;
  min: number;
  nextLabel: string | null;
  nextMin: number | null;
  remaining: number;
  progress: number;
};

export type Notification = {
  id: number;
  title: string;
  body: string;
  kind: string;
  read: boolean;
  createdAt: string;
};

export type ActivityItem = {
  id: number;
  category: string;
  title: string;
  description: string;
  amount: number;
  simulated: boolean;
  createdAt: string;
};

export type Transaction = {
  id: number;
  type: string;
  amount: number;
  status: string;
  reference: string;
  description: string;
  simulated: boolean;
  createdAt: string;
};

export type ChartPoint = { key: string; label: string; amount: number };

export type Dashboard = {
  user: User;
  wallet: Wallet;
  vip: VipInfo;
  stats: {
    teamSize: number;
    vipMembers: number;
    teamEarnings: number;
    activeMachines: number;
    totalMachines: number;
    unreadNotifications: number;
  };
  notifications: Notification[];
  activities: ActivityItem[];
  chart: ChartPoint[];
};

export type Machine = {
  id: number;
  code: string;
  name: string;
  tier: number;
  price: number;
  dailyIncome: number;
  cycleDays: number;
  totalReturn: number;
  yieldPercent: number;
  dailyRate: number;
  icon: string;
  accent: string;
  isActive: boolean;
};

export type UserMachine = {
  id: number;
  code: string;
  name: string;
  pricePaid: number;
  dailyIncome: number;
  cycleDays: number;
  startedAt: string;
  expiresAt: string;
  earned: number;
  status: string;
  daysLeft: number;
  progress: number;
};

export type PayoutAccount = {
  holderName: string;
  method: string;
  walletNumber: string;
  phone: string;
  updatedAt: string;
};

export type Deposit = {
  id: number;
  amount: number;
  method: string;
  phone: string;
  status: string;
  reference: string;
  note: string | null;
  createdAt: string;
  reviewedAt: string | null;
  provider?: string | null;
  providerStatus?: string | null;
  paymentUrl?: string | null;
  providerError?: string | null;
};

export type Withdrawal = {
  id: number;
  amount: number;
  holderName: string;
  method: string;
  accountNumber: string;
  phone: string;
  status: string;
  reference: string;
  note: string | null;
  createdAt: string;
  reviewedAt: string | null;
  provider?: string | null;
  providerStatus?: string | null;
  providerError?: string | null;
};

export type PaymentInfo = {
  automated: boolean;
  mode: 'sandbox' | 'live' | 'simulated';
  provider: string;
  country: string;
  currency: string;
  automatedMethods: string[];
  methodLabels: Record<string, string>;
};

export type PaymentIntentResult = {
  reference: string;
  amount: number;
  status: string;
  automated: boolean;
  mode: string;
  depositId?: number | null;
  providerStatus?: string | null;
  checkoutUrl?: string | null;
  instructions?: string | null;
  message?: string | null;
};

export type TeamMember = {
  publicId: string;
  fullName: string;
  vipLevel: number;
  level: number;
  levelLabel: string;
  totalInvested: number;
  joinedAt: string;
};

export type TeamOverview = {
  referralCode: string;
  stats: { totalMembers: number; vipMembers: number; teamEarnings: number };
  levels: { level: number; label: string; rate: number; count: number; vipCount: number; earnings: number }[];
  members: TeamMember[];
};
