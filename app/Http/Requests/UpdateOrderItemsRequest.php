<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Trạng thái CUỐI của món trong đơn khi sửa (bopcamping-3oky) — dùng chung admin và khách.
 * SL 0 = bỏ món. Quyền sửa kiểm ở controller (admin middleware / chủ đơn), luật nghiệp vụ ở
 * OrderItemsEditor. Giới hạn số dòng như checkout (CWE-770).
 */
class UpdateOrderItemsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string,mixed> */
    public function rules(): array
    {
        return [
            'items' => ['nullable', 'array', 'max:50'],
            'items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'items.*.quantity' => ['required', 'integer', 'min:0', 'max:99'],
            'combos' => ['nullable', 'array', 'max:20'],
            'combos.*.combo_id' => ['required', 'integer', 'exists:combos,id'],
            'combos.*.quantity' => ['required', 'integer', 'min:0', 'max:10'],
        ];
    }

    /** @return array{0:array<int,array{product_id:int,quantity:int}>,1:array<int,array{combo_id:int,quantity:int}>} */
    public function lines(): array
    {
        $data = $this->validated();

        return [$data['items'] ?? [], $data['combos'] ?? []];
    }
}
