
import { GoogleGenAI } from "@google/genai";
import { Order, Customer } from './types';

// Correct initialization using named parameter and direct environment variable
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const geminiService = {
  /**
   * Generates a professional WhatsApp summary for an order
   */
  async generateOrderWhatsAppSummary(order: Order, customer: Customer): Promise<string> {
    try {
      const itemsList = order.items.map(i => `${i.quantity}x ${i.name}`).join(', ');
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Gere uma mensagem profissional e amigável de WhatsApp para o cliente ${customer.name}. 
        Detalhes do Pedido #${order.orderNumber}:
        - Itens: ${itemsList}
        - Total: R$ ${order.total.toFixed(2)}
        - Forma de Pagamento: ${order.paymentMethod}
        - Status Atual: ${order.status}
        
        Use emojis, quebras de linha para leitura fácil e um tom de agradecimento da Distribuidora Master.`,
      });
      return response.text || this.getDefaultSummary(order, customer);
    } catch (error) {
      console.error("Gemini Error:", error);
      return this.getDefaultSummary(order, customer);
    }
  },

  getDefaultSummary(order: Order, customer: Customer): string {
    return `*PEDIDO #${order.orderNumber}* 📦\n\nOlá, ${customer.name}! Seu pedido foi registrado com sucesso.\n\n💰 *Total:* R$ ${order.total.toFixed(2)}\n💳 *Pagamento:* ${order.paymentMethod}\n📌 *Status:* ${order.status}\n\nAgradecemos a preferência!`;
  },

  /**
   * Helps with product description improvements
   */
  async enhanceProductDescription(name: string, category: string): Promise<string> {
    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: `Crie uma descrição de vendas curta (máximo 150 caracteres) para um product de distribuidora chamado "${name}" da categoria "${category}". Foco em B2B.`,
      });
      return response.text || "";
    } catch (error) {
      return "";
    }
  }
};
