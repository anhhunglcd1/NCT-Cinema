package com.example.cinemabackend.payment;
import com.example.cinemabackend.booking.BookingService;
import com.example.cinemabackend.web.Views.*;
import jakarta.servlet.http.HttpServletRequest;
import java.util.*;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.MultiValueMap;
import org.springframework.web.bind.annotation.*;
@RestController @RequestMapping("/api")
public class PaymentController {
    private final BookingService bookings; private final VnpayService vnpay;
    public PaymentController(BookingService bookings,VnpayService vnpay) { this.bookings=bookings; this.vnpay=vnpay; }
    @GetMapping("/payments/config") public Map<String,Object> config() { return Map.of("provider",bookings.provider(),"configured",bookings.simulationEnabled() || vnpay.configured(),"simulationEnabled",bookings.simulationEnabled()); }
    @GetMapping("/tickets/{id}/payment") @Transactional public PaymentView payment(Authentication auth,@PathVariable String id) {
        var t=bookings.requireOwner(auth,id); var p=bookings.payment(t);
        return new PaymentView(id,p.provider,p.status,"mock".equals(p.provider) ? bookings.simulationEnabled() : vnpay.configured(),bookings.simulationEnabled(),t.expiresAt);
    }
    @PostMapping("/tickets/{id}/payment/vnpay") public Map<String,Object> checkout(Authentication auth,@PathVariable String id,HttpServletRequest req) { return vnpay.createUrl(auth,id,req.getRemoteAddr()); }
    @GetMapping("/payments/vnpay/ipn") public Map<String,String> ipn(@RequestParam MultiValueMap<String,String> params) {
        if (params.entrySet().stream().anyMatch(e -> e.getValue().size()!=1)) return Map.of("RspCode","97","Message","Duplicate parameters");
        return vnpay.notification(params.toSingleValueMap());
    }
}

