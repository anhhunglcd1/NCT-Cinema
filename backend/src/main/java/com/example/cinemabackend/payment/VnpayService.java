package com.example.cinemabackend.payment;

import com.example.cinemabackend.booking.BookingService;
import com.example.cinemabackend.catalog.CatalogService;
import com.example.cinemabackend.domain.*;
import com.example.cinemabackend.web.*;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.time.*;
import java.time.format.DateTimeFormatter;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.*;

@Service @Transactional(isolation=Isolation.READ_COMMITTED)
public class VnpayService {
    private final BookingService bookings;
    private final String tmnCode,secret,payUrl,returnUrl;
    private static final DateTimeFormatter FORMAT=DateTimeFormatter.ofPattern("yyyyMMddHHmmss").withZone(CatalogService.ZONE);
    public VnpayService(BookingService bookings,@Value("${app.vnpay.tmn-code:}") String tmnCode,
        @Value("${app.vnpay.hash-secret:}") String secret,@Value("${app.vnpay.pay-url}") String payUrl,@Value("${app.vnpay.return-url}") String returnUrl) {
        this.bookings=bookings; this.tmnCode=tmnCode; this.secret=secret; this.payUrl=payUrl; this.returnUrl=returnUrl;
    }
    public boolean configured() { return !tmnCode.isBlank() && !secret.isBlank(); }
    private static String encode(String value) { return URLEncoder.encode(value,StandardCharsets.UTF_8); }
    private String canonical(Map<String,String> params) {
        return new TreeMap<>(params).entrySet().stream().filter(e -> e.getKey().startsWith("vnp_") && !e.getKey().equals("vnp_SecureHash") && !e.getKey().equals("vnp_SecureHashType") && e.getValue()!=null && !e.getValue().isEmpty())
            .map(e -> encode(e.getKey())+"="+encode(e.getValue())).collect(java.util.stream.Collectors.joining("&"));
    }
    public String sign(Map<String,String> params) {
        try {
            Mac mac=Mac.getInstance("HmacSHA512"); mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(canonical(params).getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IllegalStateException("Không thể tạo chữ ký thanh toán.",e); }
    }
    private boolean valid(Map<String,String> params) {
        if (!configured()) return false;
        String hash=params.get("vnp_SecureHash");
        if (hash==null || !hash.matches("[a-fA-F0-9]{128}")) return false;
        return MessageDigest.isEqual(sign(params).getBytes(StandardCharsets.US_ASCII),hash.toLowerCase(Locale.ROOT).getBytes(StandardCharsets.US_ASCII));
    }
    public Map<String,Object> createUrl(Authentication auth,String id,String ip) {
        if (!configured()) throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"Chưa cấu hình VNPAY. Cần VNPAY_TMN_CODE và VNPAY_HASH_SECRET trong file .env.");
        Ticket t=bookings.requireOwner(auth,id); Payment payment=bookings.payment(t);
        if (!"vnpay".equals(payment.provider)) throw ApiException.conflict("Vé không dùng phương thức VNPAY.");
        if (!"pending".equals(t.status) || !t.expiresAt.isAfter(Instant.now())) throw ApiException.conflict("Vé đã thanh toán, đã hủy hoặc hết hạn.");
        Map<String,String> params=new TreeMap<>();
        params.put("vnp_Version","2.1.0"); params.put("vnp_Command","pay"); params.put("vnp_TmnCode",tmnCode);
        params.put("vnp_Amount",Long.toString(Math.multiplyExact(t.total,100L))); params.put("vnp_CurrCode","VND");
        params.put("vnp_TxnRef",t.id); params.put("vnp_OrderInfo","Thanh toan ve NCT "+t.id); params.put("vnp_OrderType","other");
        params.put("vnp_Locale","vn"); params.put("vnp_ReturnUrl",returnUrl); params.put("vnp_IpAddr",ip);
        params.put("vnp_CreateDate",FORMAT.format(Instant.now())); params.put("vnp_ExpireDate",FORMAT.format(t.expiresAt));
        return Map.of("url",payUrl+"?"+canonical(params)+"&vnp_SecureHash="+sign(params),"expiresAt",t.expiresAt);
    }
    private Map<String,String> result(String code,String message) { return Map.of("RspCode",code,"Message",message); }
    public Map<String,String> notification(Map<String,String> params) {
        if (!valid(params)) return result("97","Invalid signature");
        if (!tmnCode.equals(params.get("vnp_TmnCode"))) return result("97","Invalid merchant");
        String id=params.get("vnp_TxnRef"); if (id==null) return result("01","Order not found");
        Ticket t=bookings.findForNotification(id);
        if (t==null) return result("01","Order not found");
        Payment p=bookings.payment(t);
        if (!"vnpay".equals(p.provider)) return result("99","Invalid provider");
        long amount;
        try { amount=Long.parseLong(params.getOrDefault("vnp_Amount","")); } catch (NumberFormatException e) { return result("04","Invalid amount"); }
        if (amount!=Math.multiplyExact(t.total,100L) || (params.containsKey("vnp_CurrCode") && !"VND".equals(params.get("vnp_CurrCode")))) return result("04","Invalid amount");
        if ("paid".equals(p.status)) return result("02","Order already confirmed");
        String code=params.get("vnp_ResponseCode"),status=params.get("vnp_TransactionStatus");
        if (code==null || status==null) return result("99","Missing result");
        boolean success="00".equals(code) && "00".equals(status);
        if (!"pending".equals(t.status) || !t.expiresAt.isAfter(Instant.now()) || !CatalogService.start(t.showtime).isAfter(Instant.now())) {
            if (success) p.status="requires_review";
            return result("02","Order closed; payment requires review");
        }
        if (success) {
            String transaction=params.get("vnp_TransactionNo");
            if (transaction==null || !transaction.matches("[0-9]{1,20}") || "0".equals(transaction)) return result("99","Invalid transaction");
            t.status="confirmed"; p.status="paid"; p.transactionNo=transaction; p.paidAt=Instant.now();
        } else {
            // The signed gateway failure closes the hold; a retry requires a new order.
            bookings.cancelGatewayFailure(t); p.status="failed";
        }
        return result("00","Confirm Success");
    }
}

