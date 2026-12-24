import OrderItemsEditor, {
    type OrderItemsEditorProps,
} from '@/Components/order/OrderItemsEditor';
import SiteLayout from '@/Layouts/SiteLayout';
import { Head, Link } from '@inertiajs/react';
import { ReactNode } from 'react';

/** Khách tự sửa món đơn chưa được shop xác nhận (bopcamping-3oky). */
export default function AccountOrderEdit(props: OrderItemsEditorProps) {
    return (
        <>
            <Head title={`Sửa đơn ${props.order.code}`} />
            <div className="mx-auto max-w-3xl px-4 py-8">
                <Link
                    href={props.back_url}
                    className="mb-4 inline-block text-[13px] font-semibold text-grass hover:underline"
                >
                    ← Tài khoản của tôi
                </Link>
                <p className="mb-4 rounded-control bg-[#f6efd8] px-4 py-3 text-[13px] text-[#6b5a2e]">
                    Bạn sửa được món cho tới khi shop xác nhận đơn. Sau khi lưu,
                    tụi mình sẽ gửi email xác nhận danh sách và số tiền mới.
                </p>
                <OrderItemsEditor {...props} />
            </div>
        </>
    );
}

AccountOrderEdit.layout = (page: ReactNode) => <SiteLayout>{page}</SiteLayout>;
