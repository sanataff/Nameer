import { useApi } from "@/lib/api";
import { useCallback } from "react";

export interface Notification{
    recipientId: string
    type: string; 
    eventId: string
    orderId: string
    verificationApplicationId: string
    readAt?: Date
   

}
interface NotificationResponse extends Notification{
}


interface NotificationListResponse {
  data: NotificationResponse[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}


const PAGE_SIZE = 50

function mapNotification(response: NotificationResponse): Notification {
  return {
    recipientId: response.recipientId,
    type: response.type, 
    eventId: response.eventId,
    orderId: response.orderId,
    verificationApplicationId: response.verificationApplicationId
    
  }
}
export function useNotificationApi(){
    const request = useApi()
    
      const listNotifications = useCallback(async (): Promise<Notification[]> => {
        const firstPage = await request<NotificationListResponse>(
          `/product/me?page=1&limit=${PAGE_SIZE}`,
        )
        const products = [...firstPage.data]
        for (let page = 2; page <= firstPage.meta.totalPages; page += 1) {
          const nextPage = await request<NotificationListResponse>(
            `notifications?page=${page}&limit=${PAGE_SIZE}`,
          )
          products.push(...nextPage.data)
        }
    
        return products.map(mapNotification)
      }, [request])



      const updateNoticationState = useCallback(async(id: string, input: Boolean): Promise<Notification> =>{
        const response = await request<{mapNotification: NotificationResponse}>(

              `/notifications/:notificationId/read/${encodeURIComponent(id)}`,
              { method: 'PATCH', body: input },
            )
            return mapNotification(response.)
          },
          [request],

        )
      


      return listNotifications

}
