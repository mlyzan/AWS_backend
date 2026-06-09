export interface ProductEntity {
  id: string; // uuid
  title: string;
  description: string;
  price: number;
}

export const products: ProductEntity[] = [
  {
    id: '51422fcd-0366-4186-ad5b-c23059b6f64f',
    title: 'Book',
    description: 'A very interesting book',
    price: 100,
  },
  {
    id: 'c28e1102-a952-4c8e-92f7-e2c34d30af95',
    title: 'Dress',
    description: 'Nice and beautiful',
    price: 300,
  },
  {
    id: '545ff714-5097-4493-b5df-84c96c187343',
    title: 'Toy',
    description: 'Teddy bear',
    price: 50,
  },
];

export async function getProductsList() {
  return {
    body: JSON.stringify({data: products}),
    statusCode: 200,
  };
}

export async function getProductsById(event: any) {
  const product = products.find((p) => p.id === event.id);
  if (!product) {
    return {
      body: JSON.stringify({ error: 'Product not found' }),
      statusCode: 404,
    };
  }
  return {
    body: JSON.stringify({ data: product }),
    statusCode: 200,
  };
}
