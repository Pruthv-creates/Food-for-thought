import {
  CheckoutRequest,
} from "@/contracts/logistics";
import { endpoint } from "./endpoint";
import {
  place,
} from "./present";

export const checkoutPost = endpoint(({ uid, body }) =>
  place(uid, CheckoutRequest.parse(body)),
);
