import OrderItemsEditor, {
    type OrderItemsEditorProps,
} from '@/Components/order/OrderItemsEditor';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link } from '@inertiajs/react';
import { ReactNode } from 'react';

/** Admin sửa món của đơn chưa giao (bopcamping-3oky). */
export default function AdminOrderEditItems(props: OrderItemsEditorProps) {
    return (
        <>
            <Head title={`Sửa món ${props.order.code}`} />
            <div className="mx-auto max-w-3xl p-4 sm:p-6">
                <Link
                    href={props.back_url}
                    className="mb-4 inline-block text-[13px] font-semibold text-grass hover:underline"
                >
                    ← Về đơn {props.order.code}
                </Link>
                <OrderItemsEditor {...props} />
            </div>
        </>
    );
}

AdminOrderEditItems.layout = (page: ReactNode) => (
    <AdminLayout>{page}</AdminLayout>
);
