-- ==============================================================================
-- MotoSOS - Migration: Hàng đợi Auto-Dispatch & Chống tranh đơn (FOR UPDATE)
-- Chạy trong Supabase Dashboard -> SQL Editor
-- ==============================================================================

-- 1. Bổ sung cột quản lý hàng đợi điều phối vào bảng rescue_orders
ALTER TABLE public.rescue_orders
ADD COLUMN IF NOT EXISTS dispatch_queue JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS current_candidate_index INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS offer_expires_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS search_radius_km INTEGER DEFAULT 5,
ADD COLUMN IF NOT EXISTS is_priority_member BOOLEAN DEFAULT FALSE;

-- 2. Hàm chuyển sang thợ tiếp theo trong hàng đợi (chống race condition bằng FOR UPDATE)
CREATE OR REPLACE FUNCTION public.advance_dispatch_queue(
  p_order_id UUID,
  p_reason TEXT DEFAULT 'timeout'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_order RECORD;
  v_queue JSONB;
  v_next_index INTEGER;
  v_queue_len INTEGER;
  v_next_candidate JSONB;
  v_new_expiry TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_order
  FROM public.rescue_orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND OR UPPER(COALESCE(v_order.status, '')) <> 'SEARCHING' THEN
    RETURN jsonb_build_object('status', COALESCE(v_order.status, 'not_found'));
  END IF;

  v_queue := COALESCE(v_order.dispatch_queue, '[]'::jsonb);
  v_queue_len := jsonb_array_length(v_queue);
  v_next_index := COALESCE(v_order.current_candidate_index, 0) + 1;

  -- Đánh dấu trạng thái thợ vừa bỏ qua / quá giờ
  IF COALESCE(v_order.current_candidate_index, 0) < v_queue_len THEN
    v_queue := jsonb_set(
      v_queue,
      ARRAY[COALESCE(v_order.current_candidate_index, 0)::text, 'offer_status'],
      to_jsonb(p_reason)
    );
  END IF;

  -- Nếu còn thợ kế tiếp trong hàng đợi -> gán độc quyền trong 15 giây
  IF v_next_index < v_queue_len THEN
    v_new_expiry := NOW() + INTERVAL '15 seconds';
    v_queue := jsonb_set(
      v_queue,
      ARRAY[v_next_index::text, 'offer_status'],
      '"offering"'::jsonb
    );
    v_next_candidate := v_queue -> v_next_index;

    UPDATE public.rescue_orders
    SET dispatch_queue = v_queue,
        current_candidate_index = v_next_index,
        offer_expires_at = v_new_expiry
    WHERE id = p_order_id;

    RETURN jsonb_build_object(
      'status', 'offering',
      'candidate_index', v_next_index,
      'candidate', v_next_candidate,
      'offer_expires_at', v_new_expiry
    );
  ELSE
    -- Hết hàng đợi hiện tại -> báo trạng thái exhausted để client mở rộng bán kính
    UPDATE public.rescue_orders
    SET dispatch_queue = v_queue,
        current_candidate_index = v_next_index,
        offer_expires_at = NULL
    WHERE id = p_order_id;

    RETURN jsonb_build_object('status', 'exhausted');
  END IF;
END;
$$;
