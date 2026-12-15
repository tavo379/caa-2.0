import { AsciiLoader } from '@/components/AsciiLoader'

export default function Loading() {
    return (
        <div className="loading" style={{ height: 'calc(100vh - 100px)' }}>
            <AsciiLoader />
        </div>
    )
}
