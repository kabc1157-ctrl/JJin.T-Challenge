import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = { title: 'JJin.T', description: '가까운 사람과 함께 지키는 운동 약속' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body>{children}</body></html>
}
