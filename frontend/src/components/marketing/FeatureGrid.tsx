import React from "react"
import { Card, CardBody } from "@heroui/react"
import { Icon } from "@iconify/react"

interface Feature {
  icon: string
  title: string
  description: string
}

interface FeatureGridProps {
  title: string
  features: Feature[]
}

const features_fa: Feature[] = [
  {
    icon: "mdi:lightbulb-on-outline",
    title: "ویژگی اول",
    description: "این یک توضیح برای ویژگی اول است.",
  },
  {
    icon: "mdi:chart-line",
    title: "ویژگی دوم",
    description: "این یک توضیح برای ویژگی دوم است.",
  },
  {
    icon: "mdi:lock-outline",
    title: "ویژگی سوم",
    description: "این یک توضیح برای ویژگی سوم است.",
  },
]

export const FeatureGrid: React.FC<FeatureGridProps> = () => {
  return (
    <div className="bg-gray-50 dark:bg-gray-900 py-20">
      <div className="page-container">
        <h2 className="text-4xl font-bold text-center text-gray-800 dark:text-white mb-12">
          ویژگی های ما
        </h2>
        <div
          className="grid grid-cols-3 gap-8 mobile:grid-cols-1"
          dir="rtl"
        >
          {features_fa.map((feature, index) => (
            <Card key={index} className="container container_standard_6xl text-right">
              <CardBody className="container__body text-right !p-0">
                <div className="flex justify-center">
                  <div className="p-4 bg-primary-100 dark:bg-primary-900 rounded-full">
                    <Icon
                      icon={feature.icon}
                      className="w-8 h-8 text-primary"
                    />
                  </div>
                </div>
                <h3 className="text-xl font-semibold text-gray-800 dark:text-white">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-300">
                  {feature.description}
                </p>
              </CardBody>
            </Card>
          ))}
        </div>
      </div>
    </div>
  )
}
